import React from 'react';

export default function Footer({ onNavigate }) {
  return (
    <footer className="hb-footer">
      <div className="hb-footer-inner">
        <div className="hb-footer-identity">
          <img
            src="/assets/hb-logo-transparent.png"
            alt="HB HeadBlack"
            style={{ height: 42, width: 'auto', objectFit: 'contain', flexShrink: 0 }}
          />
          <div>
            <div className="hb-footer-brand">
              HB HEADBLACK | TECH &amp; SECURITY (HB HEADBLACK LTDA)
            </div>
            <div className="hb-footer-sub">
              &ldquo;Do código ao componente.&rdquo; • Hardware • Software • Cyber • Camaragibe, PE — Brasil
            </div>
          </div>
        </div>

        <div className="hb-footer-links">
          <a href="#inicio" className="hb-nav-link">Início</a>
          <a href="#visao" className="hb-nav-link">Visão</a>
          <a href="#essencia" className="hb-nav-link">Pilares</a>
          <a href="#universo" className="hb-nav-link">Universo</a>
          <button
            type="button"
            className="hb-nav-link"
            onClick={() => onNavigate('/cornelius')}
          >
            Cornelius AI
          </button>
          <button
            type="button"
            className="hb-nav-link"
            onClick={() => onNavigate('/errorcause')}
          >
            ErrorCause
          </button>
          <a href="#quem-somos" className="hb-nav-link">Quem Somos</a>
          <button
            type="button"
            className="hb-nav-link"
            style={{ fontSize: 11, opacity: 0.45, fontFamily: 'var(--font-mono)' }}
            onClick={() => onNavigate('/hb-admin')}
            title="Painel Administrativo Restrito"
          >
            [Admin]
          </button>
          <button
            type="button"
            className="hb-nav-link"
            style={{ fontSize: 11, opacity: 0.45, fontFamily: 'var(--font-mono)' }}
            onClick={() => onNavigate('/sentinel-warnings')}
            title="Rota Separada de Warnings Silenciosos"
          >
            [Warnings]
          </button>
        </div>
      </div>
    </footer>
  );
}
