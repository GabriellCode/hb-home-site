import React, { useEffect, useRef } from 'react';

/**
 * Singleton IntersectionObserver compartilhado para todo o site.
 * Zero re-renders do React durante o scroll: manipula classes CSS diretamente na GPU
 * (apenas opacity e translate3d) garantindo 60fps constantes com Fade-In ao entrar
 * na viewport e Fade-Out suave ao sair.
 */
let sharedObserver = null;

function getSharedObserver() {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
    return null;
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          const el = entry.target;
          if (entry.isIntersecting) {
            el.classList.add('hb-fade-visible');
            el.classList.remove('hb-fade-exited');
          } else {
            el.classList.remove('hb-fade-visible');
            // Indica se saiu pelo topo ou por baixo para direção natural do fade-out
            if (entry.boundingClientRect.top < 0) {
              el.classList.add('hb-fade-exited');
            } else {
              el.classList.remove('hb-fade-exited');
            }
          }
        }
      },
      {
        root: null,
        rootMargin: '-6% 0px -6% 0px',
        threshold: [0.08, 0.18]
      }
    );
  }
  return sharedObserver;
}

export default function FadeReveal({ children, className = '', delayMs = 0 }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const rootEl = containerRef.current;
    const observer = getSharedObserver();
    if (!rootEl || !observer) {
      if (rootEl) rootEl.classList.add('hb-fade-visible');
      return;
    }

    observer.observe(rootEl);

    // Observa também os cards internos com stagger leve e sem custo de JS
    const childTargets = rootEl.querySelectorAll(
      '.essencia-card, .project-card, .channel-card, .node-spec-box, .founder-identity-card, .founder-details-panel, .universo-banner, .visao-grid'
    );
    childTargets.forEach((card, idx) => {
      card.classList.add('hb-fade-unit');
      card.style.setProperty('--hb-stagger', `${Math.min(idx * 65, 260)}ms`);
      observer.observe(card);
    });

    return () => {
      observer.unobserve(rootEl);
      childTargets.forEach((card) => observer.unobserve(card));
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`hb-fade-section ${className}`.trim()}
      style={delayMs ? { '--hb-stagger': `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  );
}
