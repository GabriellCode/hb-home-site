import React, { useState } from 'react';

export default function VisaoSection() {
  const [orbitTilt, setOrbitTilt] = useState({ x: 0, y: 0 });

  return (
    <section
      id="visao"
      className="hb-section"
      onMouseMove={(e) => {
        if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
        const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 14;
        setOrbitTilt({ x: nx, y: ny });
      }}
      onMouseLeave={() => setOrbitTilt({ x: 0, y: 0 })}
    >
      <div className="hb-section-inner">
        <div className="visao-grid">
          <div>
            <span className="section-index-label">
              01 / VISÃO — HARDWARE • SOFTWARE • CYBER
            </span>
            <h2 className="section-heading-xl" style={{ marginBottom: 14 }}>
              PENSAR FORA DA ÓRBITA.
            </h2>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
                color: '#ffffff',
                marginBottom: 22,
                letterSpacing: '0.04em'
              }}
            >
              &ldquo;Do código ao componente.&rdquo; — Performance e proteção para você.
            </div>
            <p className="section-body-copy" style={{ marginBottom: 18 }}>
              A <strong>HB HeadBlack | Tech &amp; Security</strong> parte de uma
              ideia simples: novas perspectivas começam quando deixamos o
              esperado para trás. A verdadeira performance e a segurança só
              existem quando a aplicação web e a máquina onde ela roda trabalham
              em total sintonia.
            </p>
            <p className="section-body-copy">
              Em um cenário digital onde o desempenho de um site ou sistema
              depende diretamente da sua estabilidade e blindagem, eliminamos
              elos fracos para que cada projeto opere com velocidade máxima,
              arquitetura moderna e proteção ativa contra ameaças.
            </p>
          </div>

          <div
            className="hb-orbital-stage"
            style={{
              transform: `translate3d(${orbitTilt.x}px, ${orbitTilt.y}px, 0)`
            }}
          >
            <div className="hb-orbital-glow" />

            <svg className="hb-orbit-svg" viewBox="0 0 440 440">
              <g className="orbit-group-1">
                <ellipse
                  cx="220"
                  cy="220"
                  rx="195"
                  ry="112"
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1"
                  transform="rotate(-28 220 220)"
                />
                <circle cx="388" cy="130" r="4" fill="#ffffff" />
              </g>
              <g className="orbit-group-2">
                <ellipse
                  cx="220"
                  cy="220"
                  rx="195"
                  ry="112"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1"
                  transform="rotate(32 220 220)"
                />
                <circle cx="62" cy="312" r="2.8" fill="#ffffff" />
              </g>
              <g className="orbit-group-3">
                <ellipse
                  cx="220"
                  cy="220"
                  rx="126"
                  ry="205"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                  transform="rotate(8 220 220)"
                />
              </g>
            </svg>

            <div
              className="hb-orbital-core"
              style={{
                background: '#080808',
                border: '1.5px solid rgba(255,255,255,0.65)',
                boxShadow: '0 0 70px rgba(255, 255, 255, 0.22)',
                padding: 18
              }}
            >
              <img
                src="/assets/hb-logo-transparent.png"
                alt="HB HeadBlack"
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>

        {/* CONCEITO "DO CÓDIGO AO COMPONENTE" */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 20,
            marginTop: 56,
            paddingTop: 40,
            borderTop: '1px solid var(--border-subtle)'
          }}
        >
          <div className="node-spec-box">
            <div className="node-spec-label">01 // VISÃO PONTA A PONTA</div>
            <div className="node-spec-val" style={{ marginBottom: 6 }}>
              Da Interface ao Servidor Físico
            </div>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 1.55 }}>
              Atendemos desde a concepção da interface de um site ou SaaS até a
              otimização física do hardware da estação de trabalho ou servidor.
            </p>
          </div>

          <div className="node-spec-box">
            <div className="node-spec-label">02 // SECURITY BY DESIGN</div>
            <div className="node-spec-val" style={{ marginBottom: 6 }}>
              Segurança Integrada desde a Base
            </div>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 1.55 }}>
              Protegemos tanto a camada lógica (código, banco de dados e tráfego
              web) quanto a integridade física dos equipamentos.
            </p>
          </div>

          <div className="node-spec-box">
            <div className="node-spec-label">03 // ALTA PERFORMANCE</div>
            <div className="node-spec-val" style={{ marginBottom: 6 }}>
              Foco em Resultado Real
            </div>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.62)', lineHeight: 1.55 }}>
              Entregamos sistemas rápidos, seguros e preparados para escalar sem
              gargalos técnicos.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
