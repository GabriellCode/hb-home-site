import React from 'react';

export default function FounderSection({ founder }) {
  if (!founder) return null;

  return (
    <section id="quem-somos" className="hb-section">
      <div className="hb-section-inner">
        <span className="section-index-label">
          06 / QUEM SOMOS — HB HEADBLACK | TECH &amp; SECURITY
        </span>
        <h2 className="section-heading-xl">
          DO CÓDIGO AO COMPONENTE.
        </h2>

        <div className="founder-layout">
          {/* IDENTIDADE DO FUNDADOR E RESPONSÁVEL TÉCNICO */}
          <div className="founder-identity-card">
            <div>
              <div className="founder-monogram">GC</div>
              <h3 className="founder-name">
                {founder.name || 'Gabriell Cavalcanti Correia'}
              </h3>
              <div className="founder-handle">
                Portfólio &amp; Código: github.com/{founder.handle || 'GabriellCode'}
              </div>

              <div className="founder-badges">
                <span className="founder-badge">Fundador &amp; CEO</span>
                <span className="founder-badge">Responsável Técnico</span>
                <span className="founder-badge">Programador</span>
                <span className="founder-badge">Brasileiro 🇧🇷</span>
              </div>

              <div className="node-spec-box" style={{ marginBottom: 18 }}>
                <div className="node-spec-label">RAZÃO &amp; SEDE OPERACIONAL</div>
                <div className="node-spec-val" style={{ fontSize: 12.5 }}>
                  HB HeadBlack | Tech &amp; Security (HB HeadBlack LTDA)
                  <br />
                  Camaragibe, Pernambuco — Brasil
                </div>
              </div>
            </div>

            <a
              href={founder.githubUrl || 'https://github.com/GabriellCode'}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-white-solid"
              style={{ width: '100%', marginTop: 8 }}
            >
              <span>Acessar GitHub (GabriellCode)</span>
              <span>↗</span>
            </a>
          </div>

          {/* QUEM SOMOS + DIRETRIZES INSTITUCIONAIS (MISSÃO, VISÃO, VALORES) */}
          <div className="founder-details-panel">
            <div>
              <span className="section-index-label">
                HARDWARE • SOFTWARE • CYBER — PERFORMANCE E PROTEÇÃO PARA VOCÊ
              </span>
              <h3
                style={{
                  fontSize: 21,
                  fontWeight: 800,
                  marginBottom: 14,
                  lineHeight: 1.35
                }}
              >
                Soluções digitais e físicas de alta performance sem elos fracos.
              </h3>
              <p className="section-body-copy" style={{ maxWidth: '100%', marginBottom: 18 }}>
                A <strong>HB HeadBlack | Tech &amp; Security</strong> é uma
                empresa de tecnologia e segurança da informação projetada para
                entregar soluções digitais e físicas de alta performance.
                Atuamos no desenvolvimento de sites e aplicativos para qualquer
                modelo de negócio — incluindo blogs, lojas virtuais
                (e-commerce), plataformas SaaS e portais sob medida — aliados à
                segurança completa de aplicações web e à engenharia e manutenção
                de hardware.
              </p>

              {/* MISSÃO & VISÃO */}
              <div className="founder-mission-grid">
                <div className="node-spec-box">
                  <div className="node-spec-label">NOSSA MISSÃO</div>
                  <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.78)', lineHeight: 1.5 }}>
                    Entregar soluções tecnológicas completas — da criação e
                    segurança de sites, e-commerces e plataformas SaaS à
                    engenharia de hardware — garantindo máxima performance e
                    proteção para clientes e negócios.
                  </p>
                </div>
                <div className="node-spec-box">
                  <div className="node-spec-label">NOSSA VISÃO</div>
                  <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.78)', lineHeight: 1.5 }}>
                    Consolidar-se como referência em tecnologia integrada e
                    segurança digital, unindo desenvolvimento web moderno,
                    cibersegurança aplicada e excelência em hardware.
                  </p>
                </div>
              </div>
            </div>

            {/* VALORES INSTITUCIONAIS */}
            <div className="founder-spec-grid">
              <div className="founder-spec-item">
                <div className="node-spec-label">01 // RIGOR TÉCNICO</div>
                <div className="node-spec-val" style={{ fontSize: 12.5 }}>
                  Compromisso irrestrito com qualidade, arquitetura limpa e
                  padrões internacionais de engenharia.
                </div>
              </div>
              <div className="founder-spec-item">
                <div className="node-spec-label">02 // SECURITY BY DESIGN</div>
                <div className="node-spec-val" style={{ fontSize: 12.5 }}>
                  A proteção de sites, dados e equipamentos faz parte de cada
                  etapa do projeto.
                </div>
              </div>
              <div className="founder-spec-item">
                <div className="node-spec-label">03 // TRANSPARÊNCIA &amp; ÉTICA</div>
                <div className="node-spec-val" style={{ fontSize: 12.5 }}>
                  Atendimento direto, ético e orientado às reais necessidades de
                  cada cliente.
                </div>
              </div>
              <div className="founder-spec-item">
                <div className="node-spec-label">04 // ALTA PERFORMANCE</div>
                <div className="node-spec-val" style={{ fontSize: 12.5 }}>
                  Otimização contínua para eliminar lentidão, falhas e
                  vulnerabilidades.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
