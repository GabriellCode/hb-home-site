import React from 'react';

export default function EssenciaSection() {
  return (
    <section id="essencia" className="hb-section">
      <div className="hb-section-inner">
        {/* BLOCO 1: ESSÊNCIA ORIGINAL DO LAYOUT */}
        <div className="essencia-header">
          <div>
            <span className="section-index-label">02 / ESSÊNCIA &amp; PILARES</span>
            <h2 className="section-heading-xl">NOSSO IMPULSO.</h2>
          </div>
          <p className="essencia-right-note">
            Três ideias que dão forma a esta identidade e três pilares técnicos
            que sustentam cada entrega.
          </p>
        </div>

        <div className="essencia-cards-grid">
          <div className="essencia-card">
            <span className="essencia-card-num">01 / PERSPECTIVA</span>
            <div>
              <div className="essencia-card-icon">
                <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
                  <circle cx="23" cy="23" r="21" stroke="rgba(255,255,255,0.62)" strokeWidth="1" />
                </svg>
              </div>
              <h3 className="essencia-card-title">SOFTWARE — SITES, APPS &amp; SAAS</h3>
              <p className="essencia-card-desc" style={{ marginBottom: 12 }}>
                Ver além do que está à frente. Construímos ecossistemas digitais
                completos para todos os segmentos: sites institucionais, blogs
                otimizados para SEO, lojas virtuais (e-commerce), sistemas SaaS
                multiusuário, aplicativos e automações sob medida.
              </p>
              <div className="project-tags-row">
                <span className="project-tag">React &amp; Node.js</span>
                <span className="project-tag">Java Spring Boot</span>
                <span className="project-tag">SaaS &amp; E-commerce</span>
              </div>
            </div>
          </div>

          <div className="essencia-card">
            <span className="essencia-card-num">02 / ATITUDE</span>
            <div>
              <div className="essencia-card-icon">
                <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
                  <rect
                    x="23"
                    y="2"
                    width="29.7"
                    height="29.7"
                    transform="rotate(45 23 2)"
                    stroke="rgba(255,255,255,0.62)"
                    strokeWidth="1"
                  />
                </svg>
              </div>
              <h3 className="essencia-card-title">CYBER — SEGURANÇA &amp; BLINDAGEM</h3>
              <p className="essencia-card-desc" style={{ marginBottom: 12 }}>
                Questionar o padrão e eliminar vulnerabilidades. Realizamos
                blindagem de sites e aplicações web, proteção contra invasões,
                auditorias de código, análise de vulnerabilidades, firewalls,
                proteção de APIs, hardening de servidores e segurança de dados.
              </p>
              <div className="project-tags-row">
                <span className="project-tag">Hardening</span>
                <span className="project-tag">AppSec &amp; API Shield</span>
                <span className="project-tag">Monitoramento Ativo</span>
              </div>
            </div>
          </div>

          <div className="essencia-card">
            <span className="essencia-card-num">03 / MOVIMENTO</span>
            <div>
              <div className="essencia-card-icon">
                <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
                  <circle cx="23" cy="23" r="19" stroke="rgba(255,255,255,0.62)" strokeWidth="1" />
                  <circle cx="23" cy="23" r="10" stroke="rgba(255,255,255,0.62)" strokeWidth="1" />
                </svg>
              </div>
              <h3 className="essencia-card-title">HARDWARE — ENGENHARIA FÍSICA</h3>
              <p className="essencia-card-desc" style={{ marginBottom: 12 }}>
                Continuar evoluindo do código ao componente. Atuação técnica
                especializada em montagem personalizada, diagnóstico avançado de
                falhas, manutenção preventiva/corretiva, controle térmico e
                upgrades estratégicos para estações de trabalho e servidores.
              </p>
              <div className="project-tags-row">
                <span className="project-tag">Diagnóstico Avançado</span>
                <span className="project-tag">Controle Térmico</span>
                <span className="project-tag">Workstations &amp; Servers</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
