import React from 'react';

export default function HeroSection() {
  return (
    <section id="inicio" className="hero-section">
      <div className="hero-bg-photo" />
      <div className="hero-grid-overlay" />

      <div className="hero-lake-rings" aria-hidden="true">
        <div className="hero-lake-rings-inner" />
      </div>

      <div className="hero-container">
        <div className="hero-left-col">
          <div className="hero-kicker">
            HB / HEAD BLACK — UMA NOVA PERSPECTIVA
          </div>

          <div className="hero-kinetic-glyph" aria-hidden="true">
            <div className="glyph-top" />
            <div className="glyph-bot" />
          </div>

          <p className="hero-description">
            Ideias que desafiam o óbvio. Uma presença feita para olhar mais
            longe, pensar diferente e abrir novas possibilidades.
          </p>

          <div className="hero-scroll-indicator">
            <span>01 / 04 — SCROLL PARA EXPLORAR</span>
            <span>↓</span>
          </div>
        </div>

        <div className="hero-center-cta">
          <a href="#visao" className="btn-explore-visao">
            <span>Explore a visão</span>
            <span>↗</span>
          </a>
        </div>

        <div className="hero-spacer-col" aria-hidden="true" />
      </div>
    </section>
  );
}
