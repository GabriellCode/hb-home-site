import React, { useState, useEffect } from 'react';

const NAV_ITEMS = [
  { href: '#visao', label: 'Visão' },
  { href: '#essencia', label: 'Essência' },
  { href: '#universo', label: 'Universo' },
  { href: '#projetos', label: 'Projetos' },
  { href: '#quem-somos', label: 'Quem Somos' },
  { href: '#comunidade', label: 'Comunidade' }
];

export default function Navbar({ onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > 960) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [menuOpen]);

  const handleOpenCornelius = () => {
    setMenuOpen(false);
    onNavigate('/cornelius');
  };

  const handleOpenErrorCause = () => {
    setMenuOpen(false);
    onNavigate('/errorcause');
  };

  return (
    <>
      <header className="hb-navbar">
        <a href="#inicio" className="hb-brand" onClick={() => setMenuOpen(false)}>
          <img
            src="/assets/hb-logo-transparent.png"
            alt="HB HeadBlack Logo"
            className="hb-brand-logo-img"
          />
          <span className="hb-brand-title">HEAD BLACK</span>
        </a>

        <nav className="hb-nav-links hb-nav-desktop" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="hb-nav-link">
              {item.label}
            </a>
          ))}
          <button
            type="button"
            className="hb-nav-link"
            onClick={handleOpenErrorCause}
          >
            ErrorCause
          </button>
          <button
            type="button"
            className="hb-nav-pill"
            onClick={handleOpenCornelius}
          >
            <span className="status-dot-pulse" />
            Acessar Cornelius.AI ↗
          </button>
        </nav>

        <div className="hb-nav-mobile-actions">
          <button
            type="button"
            className="hb-nav-pill hb-nav-pill-compact"
            onClick={handleOpenCornelius}
          >
            <span className="status-dot-pulse" />
            Cornelius ↗
          </button>
          <button
            type="button"
            className={`hb-menu-toggle ${menuOpen ? 'is-open' : ''}`}
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={menuOpen}
            aria-controls="hb-mobile-drawer"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className="hb-mobile-backdrop"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div
        id="hb-mobile-drawer"
        className={`hb-mobile-drawer ${menuOpen ? 'is-open' : ''}`}
        aria-hidden={!menuOpen}
      >
        <nav className="hb-mobile-drawer-nav" aria-label="Navegação mobile">
          {NAV_ITEMS.map((item, idx) => (
            <a
              key={item.href}
              href={item.href}
              className="hb-mobile-nav-link"
              onClick={() => setMenuOpen(false)}
            >
              <span className="hb-mobile-nav-idx">0{idx + 1}</span>
              <span>{item.label}</span>
              <span className="hb-mobile-nav-arrow">→</span>
            </a>
          ))}
          <button
            type="button"
            className="hb-mobile-nav-link"
            style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer' }}
            onClick={handleOpenErrorCause}
          >
            <span className="hb-mobile-nav-idx">07</span>
            <span>ErrorCause (Cornelius)</span>
            <span className="hb-mobile-nav-arrow">→</span>
          </button>
          <button
            type="button"
            className="btn-white-solid hb-mobile-cornelius-btn"
            onClick={handleOpenCornelius}
          >
            <span className="status-dot-pulse" style={{ background: '#000', boxShadow: 'none' }} />
            <span>Acessar Cornelius.AI ↗</span>
          </button>
        </nav>
      </div>
    </>
  );
}
