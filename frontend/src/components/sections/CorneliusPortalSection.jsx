import React from 'react';

export default function CorneliusPortalSection({ onNavigate }) {
  return (
    <section id="cornelius" className="hb-section">
      <div className="hb-section-inner">
        <div className="cornelius-portal-card">
          <div className="cornelius-portal-copy">
            <span className="section-index-label">
              04 / AGENTE DE IA AUTÔNOMO — PÁGINA DEDICADA
            </span>
            <div style={{ margin: '14px 0 18px' }}>
              <img
                src="/assets/logo.png"
                alt="Cornelius.AI"
                style={{ height: 34, width: 'auto', maxWidth: '100%' }}
              />
            </div>
            <p className="section-body-copy" style={{ maxWidth: '100%' }}>
              Acesse a página exclusiva do <strong>Cornelius.AI</strong> — o
              mordomo pessoal autônomo da HB / Head Black operando em{' '}
              <strong>Java 21 LTS</strong> no notebook dedicado (
              <strong>Intel Core i7 2ª Geração, 8GB RAM, SSD</strong>) ou
              localmente, agora equipado com o módulo{' '}
              <strong>ErrorCause</strong> para detecção e depuração inteligente
              de logs e stack traces com Base de Erros Local.
            </p>
          </div>

          <div className="cornelius-portal-actions">
            <button
              type="button"
              className="btn-white-solid"
              style={{ marginTop: 0, width: '100%' }}
              onClick={() => onNavigate('/cornelius')}
            >
              <span>Abrir Página do Cornelius.AI</span>
              <span>→</span>
            </button>
            <button
              type="button"
              className="btn-explore-visao"
              style={{ width: '100%' }}
              onClick={() => onNavigate('/errorcause')}
            >
              <span>ErrorCause (Detecção de Erros)</span>
              <span>↗</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
