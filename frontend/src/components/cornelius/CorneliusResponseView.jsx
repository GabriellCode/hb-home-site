import React from 'react';

function renderInlineFormatting(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="ec-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx} style={{ color: 'rgba(255,255,255,0.72)' }}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function CorneliusResponseView({ text }) {
  if (!text) return null;

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let inCodeBlock = false;
  let codeLines = [];

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (inCodeBlock) {
        blocks.push(
          <pre key={`code-${idx}`} className="ec-code-block">
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    if (!trimmed) {
      blocks.push(<div key={`sp-${idx}`} className="ec-md-spacer" />);
      return;
    }

    const sectionMatch = trimmed.match(
      /^[-*]?\s*\*\*(Resumo do erro|Causa provável|Como debugar e resolver|O que verificar se persistir):?\*\*\s*(.*)$/i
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

    if (/^\d+\.\s+/.test(trimmed)) {
      blocks.push(
        <div key={`ol-${idx}`} className="ec-list-item ec-numbered">
          {renderInlineFormatting(trimmed)}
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
      <pre key="code-final" className="ec-code-block">
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
  }

  return <div className="ec-markdown">{blocks}</div>;
}
