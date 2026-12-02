import React from 'react';

export default function ServicesSection({ channels, onOpenDiscordModal }) {
  return (
    <section id="comunidade" className="hb-section">
      <div className="hb-section-inner">
        <div className="essencia-header" style={{ marginBottom: 16 }}>
          <div>
            <span className="section-index-label">
              07 / CONTRATE NOSSAS SOLUÇÕES
            </span>
            <h2 className="section-heading-xl">
              TENHA NOSSOS SERVIÇOS.
            </h2>
          </div>
          <p className="essencia-right-note" style={{ maxWidth: 360 }}>
            Quer levar a engenharia da HB Head Black, agentes de IA
            autônomos ou sistemas sob medida para a sua operação? Fale
            conosco por qualquer um dos canais abaixo.
          </p>
        </div>

        <div className="social-channels-grid">
          <div
            className="channel-card"
            onClick={onOpenDiscordModal}
            role="button"
            tabIndex={0}
          >
            <div>
              <span className="channel-platform">01 // CENTRAL DE CLIENTES</span>
              <h3 className="channel-title">Discord Oficial</h3>
              <div className="channel-handle">Atendimento & Demonstrações</div>
              <p className="channel-sub">
                Entre em nosso servidor para conhecer nossas soluções em
                funcionamento e solicitar serviços personalizados.
              </p>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, marginTop: 18 }}>
              Acessar Discord ↗
            </div>
          </div>

          <a
            href={channels?.instagramHb || 'https://www.instagram.com/hb.headblack/'}
            target="_blank"
            rel="noopener noreferrer"
            className="channel-card"
          >
            <div>
              <span className="channel-platform">02 // PORTFÓLIO & DIRECT</span>
              <h3 className="channel-title">HB Head Black</h3>
              <div className="channel-handle">@hb.headblack</div>
              <p className="channel-sub">
                Conheça nossas entregas comerciais e envie uma mensagem
                direta para orçamentos e parcerias.
              </p>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, marginTop: 18 }}>
              Solicitar via @hb.headblack ↗
            </div>
          </a>

          <a
            href={channels?.instagramCornelius || 'https://www.instagram.com/corneliusai.1/'}
            target="_blank"
            rel="noopener noreferrer"
            className="channel-card"
          >
            <div>
              <span className="channel-platform">03 // SOLUÇÕES EM IA</span>
              <h3 className="channel-title">Cornelius.AI</h3>
              <div className="channel-handle">@corneliusai.1</div>
              <p className="channel-sub">
                Veja como nossos agentes de Inteligência Artificial podem
                automatizar e escalar o seu negócio.
              </p>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, marginTop: 18 }}>
              Conhecer @corneliusai.1 ↗
            </div>
          </a>

          <a
            href={`https://wa.me/${channels?.whatsappNumber || '5581991422131'}?text=${encodeURIComponent(
              'Olá! Vim pelo site da HB Head Black e tenho interesse em contratar os serviços de vocês.'
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="channel-card"
          >
            <div>
              <span className="channel-platform">04 // COMERCIAL & ORÇAMENTOS</span>
              <h3 className="channel-title">WhatsApp</h3>
              <div className="channel-handle">
                {channels?.whatsappDisplay || '(81) 99142-2131'}
              </div>
              <p className="channel-sub">
                Fale diretamente com nossa equipe comercial para contratar
                projetos, sistemas ou licenciamento.
              </p>
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, marginTop: 18 }}>
              Contratar via WhatsApp ↗
            </div>
          </a>
        </div>
      </div>
    </section>
  );
}
