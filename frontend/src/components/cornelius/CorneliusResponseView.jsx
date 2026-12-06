import React, { useState } from 'react';

function renderInlineFormatting(text) {
  const tokenRegex = /(\[[^\]]+\]\((?:https?:\/\/[^\s)]+|\/[^\s)]+)\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)$/);
    if (linkMatch) {
      const isExternal = linkMatch[2].startsWith('http');
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          className="ec-inline-link"
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
        >
          {linkMatch[1]}
        </a>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="ec-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} style={{ color: 'rgba(255,255,255,0.74)' }}>
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="ec-code-wrap">
      <div className="ec-code-header">
        <span>{language || 'code'}</span>
        <button type="button" className="ec-code-copy" onClick={handleCopy}>
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="ec-code-block">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function CorneliusResponseView({ text, variant = 'default' }) {
  if (!text) return null;

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let inCodeBlock = false;
  let codeLang = '';
  let codeLines = [];
  let lastWasSpacer = false;

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        blocks.push(
          <CodeBlock key={`code-${idx}`} language={codeLang} code={codeLines.join('\n')} />
        );
        codeLines = [];
        codeLang = '';
        inCodeBlock = false;
        lastWasSpacer = false;
      } else {
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim();
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    if (!trimmed) {
      if (!lastWasSpacer && blocks.length > 0) {
        blocks.push(<div key={`sp-${idx}`} className="ec-md-spacer" />);
        lastWasSpacer = true;
      }
      return;
    }

    lastWasSpacer = false;

    const sectionMatch = trimmed.match(
      /^[-*]?\s*(?:\*\*)?(Resumo do erro|Causa provável|Como debugar e resolver|O que verificar se persistir):?(?:\*\*)?:?\s*(.*)$/i
    );
    if (sectionMatch) {
      blocks.push(
        <div key={`sec-${idx}`} className="ec-section-head">
          <span className="ec-section-badge">{sectionMatch[1]}</span>
          {sectionMatch[2] && (
            <p className="ec-section-inline">{renderInlineFormatting(sectionMatch[2])}</p>
          )}
        </div>
      );
      return;
    }

    if (/^[-*_]{3,}$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${idx}`} className="ec-divider" />);
      return;
    }

    if (trimmed.startsWith('> ')) {
      blocks.push(
        <blockquote key={`bq-${idx}`} className="ec-quote">
          {renderInlineFormatting(trimmed.slice(2))}
        </blockquote>
      );
      return;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <div key={`h-${idx}`} className={`ec-heading ec-heading-${headingMatch[1].length}`}>
          {renderInlineFormatting(headingMatch[2])}
        </div>
      );
      return;
    }

    const numberedMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (numberedMatch) {
      blocks.push(
        <div key={`ol-${idx}`} className="ec-list-item ec-numbered">
          <span className="ec-num-index">{numberedMatch[1]}.</span>
          <span>{renderInlineFormatting(numberedMatch[2])}</span>
        </div>
      );
      return;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      blocks.push(
        <div key={`ul-${idx}`} className="ec-list-item ec-bullet">
          <span className="ec-bullet-dot" />
          <span>{renderInlineFormatting(trimmed.replace(/^[-*•]\s+/, ''))}</span>
        </div>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="ec-paragraph">
        {renderInlineFormatting(trimmed)}
      </p>
    );
  });

  if (inCodeBlock && codeLines.length > 0) {
    blocks.push(
      <CodeBlock key="code-final" language={codeLang} code={codeLines.join('\n')} />
    );
  }

  return (
    <div className={`ec-markdown ${variant === 'chat' ? 'ec-markdown--chat' : ''}`}>
      {blocks}
    </div>
  );
}
