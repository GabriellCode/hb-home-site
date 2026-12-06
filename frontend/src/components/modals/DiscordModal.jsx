import React, { useEffect } from 'react';

export default function DiscordModal({ open, discordUrl, onClose }) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="hb-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="hb-modal-card" onClick={(e) => e.stopPropagation()}>
        <span className="section-index-label">COMUNIDADE HB // DISCORD GATEWAY</span>
        <h3 className="section-heading-xl" style={{ fontSize: 'clamp(19px, 4.5vw, 22px)', marginBottom: 14 }}>
          SERVIDOR OFICIAL DISCORD
        </h3>
        <p className="section-body-copy" style={{ fontSize: 14, marginBottom: 24 }}>
          O botão de encaminhamento para o Discord está pronto e integrado ao backend da plataforma. Assim que definir o link definitivo do convite no Painel Admin (<code>/hb-admin</code>), o redirecionamento será atualizado instantaneamente.
        </p>
        <div className="hb-modal-actions">
          <a
            href={discordUrl || 'https://discord.com'}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-white-solid"
            style={{ marginTop: 0, flex: 1 }}
          >
            Ir para o Discord ↗
          </a>
          <button
            type="button"
            className="btn-explore-visao hb-modal-close-btn"
            onClick={onClose}
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
