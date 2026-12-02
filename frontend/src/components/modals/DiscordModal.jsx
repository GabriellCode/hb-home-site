import React from 'react';

export default function DiscordModal({ open, discordUrl, onClose }) {
  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.84)',
        backdropFilter: 'blur(10px)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24
      }}
      onClick={onClose}
    >
      <div
        className="hb-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="section-index-label">COMUNIDADE HB // DISCORD GATEWAY</span>
        <h3 className="section-heading-xl" style={{ fontSize: 22, marginBottom: 14 }}>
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
