import React, { useState, useEffect, useRef } from 'react';
import ErrorCauseModule from './cornelius/ErrorCauseModule';
import CorneliusResponseView from './cornelius/CorneliusResponseView';

const INITIAL_WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  text: 'Olá. Sou o Cornelius, assistente de IA da HB HeadBlack. Como posso ajudar?',
  meta: null
};

function formatLatency(ms) {
  if (!ms || Number.isNaN(Number(ms))) return '';
  const n = Number(ms);
  return n >= 1000 ? `${(n / 1000).toFixed(1)}s` : `${Math.round(n)}ms`;
}

/**
 * Pagina Exclusiva de Acesso ao Cornelius.AI (/cornelius e /errorcause)
 * Conectada via Proxy Reverso Opaco do Spring Boot ao Notebook Secundario (i7 2th, 8GB RAM, SSD) ou Host Local.
 */
export default function CorneliusPageView({ corneliusInitial, initialTab = 'CHAT', onNavigate }) {
  const [activeTab, setActiveTab] = useState(initialTab); // CHAT | ERRORCAUSE | TELEMETRY
  const [nodeMode, setNodeMode] = useState('NOTEBOOK_I7');
  const [statusData, setStatusData] = useState(corneliusInitial || null);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [chatMessages, setChatMessages] = useState([INITIAL_WELCOME_MESSAGE]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const chatEndRef = useRef(null);

  const handleCopyMessage = (text, idx) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const handleClearChat = () => {
    if (chatSending) return;
    setChatMessages([INITIAL_WELCOME_MESSAGE]);
    setChatInput('');
  };

  const fetchStatus = async () => {
    setRefreshingStatus(true);
    try {
      const res = await fetch('/api/v1/cornelius/status');
      if (res.ok) {
        const data = await res.json();
        setStatusData(data);
      }
    } catch {
      // Fallback mantido
    } finally {
      setRefreshingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const handleSend = async (customPrompt) => {
    const textToSend = (customPrompt ?? chatInput).trim();
    if (!textToSend || chatSending) return;

    const historyToSend = chatMessages
      .filter((m) => m.id !== 'welcome')
      .slice(-12)
      .map((m) => ({ role: m.role, text: m.text }));

    const updated = [...chatMessages, { role: 'user', text: textToSend }];
    setChatMessages(updated);
    if (!customPrompt) setChatInput('');
    setChatSending(true);

    try {
      const res = await fetch('/api/v1/cornelius/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          mode: nodeMode === 'LOCAL' ? 'LOCAL' : 'NOTEBOOK',
          history: historyToSend
        })
      });
      const data = await res.json();
      const latency = formatLatency(data.timeMs);
      setChatMessages([
        ...updated,
        {
          role: 'assistant',
          text:
            data.response ||
            'Não consegui gerar uma resposta agora. Tente novamente em instantes.',
          meta: latency ? `Cornelius · ${latency}` : 'Cornelius'
        }
      ]);
    } catch {
      setChatMessages([
        ...updated,
        {
          role: 'assistant',
          text: 'Não foi possível conectar ao Cornelius agora. Verifique sua conexão e tente novamente.',
          meta: 'Offline'
        }
      ]);
    } finally {
      setChatSending(false);
    }
  };

  const ramInfo = statusData?.ram || { totalRamGb: 8.0, jvmUsedMb: 612, jvmMaxMb: 4096, jvmPercent: 22 };
  const vaultInfo = statusData?.vault || {
    usedPercent: 14,
    freeGb: '860.4',
    totalGb: '1000.0',
    savingsRatio: '68.4% (LZ77 + Huffman)',
    filesCount: 218
  };

  return (
    <div style={{ minHeight: '100vh', background: '#070707', color: '#ffffff', display: 'flex', flexDirection: 'column' }}>
      {/* TOP BAR EXCLUSIVA DA PÁGINA DO CORNELIUS */}
      <header className="hb-navbar cornelius-navbar">
        <div className="cornelius-navbar-left">
          <button
            className="hb-nav-pill"
            onClick={() => onNavigate('/')}
            style={{ cursor: 'pointer' }}
          >
            ← Voltar ao Site HB
          </button>
          <div className="cornelius-navbar-brand">
            <img src="/assets/logo.png" alt="Cornelius.AI" style={{ height: 22, width: 'auto' }} />
            <span className="cornelius-navbar-tagline">
              // AUTONOMOUS PERSONAL BUTLER
            </span>
          </div>
        </div>

        <div className="cornelius-navbar-tabs">
          <button
            className="hb-nav-pill"
            style={{
              background: activeTab === 'CHAT' ? '#ffffff' : 'transparent',
              color: activeTab === 'CHAT' ? '#000000' : '#ffffff'
            }}
            onClick={() => setActiveTab('CHAT')}
          >
            01 // Terminal de Conversa
          </button>
          <button
            className="hb-nav-pill"
            style={{
              background: activeTab === 'ERRORCAUSE' ? '#ffffff' : 'transparent',
              color: activeTab === 'ERRORCAUSE' ? '#000000' : '#ffffff'
            }}
            onClick={() => setActiveTab('ERRORCAUSE')}
          >
            02 // ErrorCause (Detecção de Erros)
          </button>
          <button
            className="hb-nav-pill"
            style={{
              background: activeTab === 'TELEMETRY' ? '#ffffff' : 'transparent',
              color: activeTab === 'TELEMETRY' ? '#000000' : '#ffffff'
            }}
            onClick={() => setActiveTab('TELEMETRY')}
          >
            03 // Hardware Notebook i7 & Cofre 1TB
          </button>
        </div>
      </header>

      {/* CONTEÚDO PRINCIPAL DA PÁGINA CORNELIUS */}
      <main className="cornelius-main">
        {/* HEADER DA ESTAÇÃO */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 24, paddingBottom: 28, borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <span className="section-index-label">
              AMBIENTE DEDICADO // CORNELIUS.AI WORKSTATION
            </span>
            <h1 className="section-heading-xl" style={{ fontSize: 'clamp(26px, 3.2vw, 38px)' }}>
              CORNELIUS.AI — MORDOMO PESSOAL AUTÔNOMO
            </h1>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.55)', marginRight: 6 }}>
              NÓ DE EXECUÇÃO:
            </span>
            <button
              className="hb-nav-pill"
              style={{
                background: nodeMode === 'NOTEBOOK_I7' ? '#ffffff' : 'transparent',
                color: nodeMode === 'NOTEBOOK_I7' ? '#000000' : '#ffffff'
              }}
              onClick={() => setNodeMode('NOTEBOOK_I7')}
            >
              <span
                className="status-dot-pulse"
                style={{ background: nodeMode === 'NOTEBOOK_I7' ? '#000' : '#fff' }}
              />
              Notebook (i7 2th • 8GB RAM • SSD)
            </button>
            <button
              className="hb-nav-pill"
              style={{
                background: nodeMode === 'LOCAL' ? '#ffffff' : 'transparent',
                color: nodeMode === 'LOCAL' ? '#000000' : '#ffffff'
              }}
              onClick={() => setNodeMode('LOCAL')}
            >
              Máquina Local (Java 21)
            </button>
          </div>
        </div>

        {/* ABA 01: CHAT E SIDEBAR DE TELEMETRIA */}
        {activeTab === 'CHAT' && (
          <div className="cornelius-layout" style={{ marginTop: 32 }}>
            <div className="cornelius-telemetry-panel">
              <div>
                <div className="cornelius-brand-header">
                  <img src="/assets/logo.png" alt="Cornelius.AI" className="cornelius-logo-img" />
                  <span className="project-lang-badge">ONLINE • PROXY BLINDADO</span>
                </div>

                <div className="node-spec-box" style={{ marginTop: 20 }}>
                  <div className="node-spec-label">HARDWARE DO NÓ SELECIONADO</div>
                  <div className="node-spec-val">
                    {nodeMode === 'NOTEBOOK_I7'
                      ? 'Notebook Dedicado: Intel Core i7 (2ª Geração) • 8GB RAM DDR3 • SSD SATA III • Java 21 LTS'
                      : 'Estação Host Local • Java 21 Virtual Threads (-Xms1024m -Xmx4096m)'}
                  </div>
                </div>

                <div className="telemetry-metrics-grid" style={{ marginTop: 14 }}>
                  <div className="metric-tile">
                    <div className="metric-tile-label">MEMÓRIA FÍSICA</div>
                    <div className="metric-tile-value">{ramInfo.totalRamGb || 8.0} GB RAM</div>
                  </div>
                  <div className="metric-tile">
                    <div className="metric-tile-label">USO JVM HEAP</div>
                    <div className="metric-tile-value">{ramInfo.jvmPercent || 22}%</div>
                  </div>
                  <div className="metric-tile">
                    <div className="metric-tile-label">COMPRESSÃO COFRE</div>
                    <div className="metric-tile-value">{vaultInfo.savingsRatio || '68.4%'}</div>
                  </div>
                  <div className="metric-tile">
                    <div className="metric-tile-label">BUSCA RAG LOCAL</div>
                    <div className="metric-tile-value">BM25 / TF-IDF</div>
                  </div>
                </div>

                <div className="node-spec-box" style={{ marginTop: 14 }}>
                  <div className="node-spec-label">SEGURANÇA CYBERSAFETY</div>
                  <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.72)', lineHeight: 1.5 }}>
                    Comunicação intermediada pelo Backend Java Spring Boot. Nenhuma API Key, token do Discord ou IP interno do notebook aparece no Inspecionar do navegador.
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn-white-solid"
                  style={{ width: '100%', marginTop: 0 }}
                  onClick={() => setActiveTab('ERRORCAUSE')}
                >
                  <span>Abrir ErrorCause (Analisar Erros)</span>
                  <span>→</span>
                </button>
                <a
                  href="https://www.instagram.com/corneliusai.1/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-explore-visao"
                  style={{ width: '100%' }}
                >
                  <span>Instagram Oficial @corneliusai.1</span>
                  <span>↗</span>
                </a>
              </div>
            </div>

            <div className="cornelius-chat-terminal cornelius-chat-terminal-page">
              <div className="terminal-top-bar">
                <span>CORNELIUS.AI // CHAT</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span>{nodeMode === 'NOTEBOOK_I7' ? 'NOTEBOOK-I7' : 'LOCAL'}</span>
                  {chatMessages.length > 1 && (
                    <button
                      type="button"
                      className="terminal-clear-btn"
                      onClick={handleClearChat}
                      disabled={chatSending}
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>

              <div className="terminal-messages">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`chat-bubble ${msg.role}`}>
                    {msg.role === 'assistant' ? (
                      <CorneliusResponseView text={msg.text} variant="chat" />
                    ) : (
                      <div className="chat-user-text">{msg.text}</div>
                    )}
                    {msg.role === 'assistant' && msg.meta && (
                      <div className="chat-meta-row">
                        <span className="chat-meta">{msg.meta}</span>
                        <button
                          type="button"
                          className="chat-copy-btn"
                          onClick={() => handleCopyMessage(msg.text, idx)}
                        >
                          {copiedIdx === idx ? 'Copiado' : 'Copiar'}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                {chatSending && (
                  <div className="chat-bubble assistant chat-bubble-thinking">
                    <span className="chat-typing-dots" aria-label="Cornelius pensando">
                      <span />
                      <span />
                      <span />
                    </span>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <div className="terminal-quick-prompts">
                <button
                  className="quick-chip"
                  onClick={() => handleSend('O que a HB HeadBlack faz?')}
                >
                  Sobre a HB HeadBlack
                </button>
                <button
                  className="quick-chip"
                  onClick={() => handleSend('Quais projetos vocês já desenvolveram?')}
                >
                  Projetos
                </button>
                <button
                  className="quick-chip"
                  onClick={() => handleSend('Como posso melhorar a segurança de uma API REST?')}
                >
                  Dica de Segurança
                </button>
                <button
                  className="quick-chip"
                  onClick={() => handleSend('Como entro em contato com a equipe?')}
                >
                  Contato
                </button>
              </div>

              <form
                className="terminal-input-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
              >
                <input
                  type="text"
                  className="terminal-input"
                  placeholder="Pergunte qualquer coisa ao Cornelius..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <button type="submit" className="terminal-send-btn" disabled={chatSending}>
                  {chatSending ? '...' : 'Enviar →'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ABA 02: MÓDULO ERRORCAUSE (DETECÇÃO E DEPURAÇÃO DE ERROS COM CORNELIUS.AI) */}
        {activeTab === 'ERRORCAUSE' && (
          <div style={{ marginTop: 28 }}>
            <ErrorCauseModule nodeMode={nodeMode} />
          </div>
        )}

        {/* ABA 03: TELEMETRIA COMPLETA DO NOTEBOOK I7 2TH & COFRE 1TB */}
        {activeTab === 'TELEMETRY' && (
          <div style={{ marginTop: 32 }}>
            <div className="cornelius-telemetry-header">
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>
                DIAGNÓSTICO DE HARDWARE — NOTEBOOK SECUNDÁRIO (INTEL CORE I7 2ª GERAÇÃO)
              </h2>
              <button className="hb-nav-pill" onClick={fetchStatus} disabled={refreshingStatus}>
                {refreshingStatus ? 'Sincronizando...' : '↻ Atualizar Telemetria do Nó'}
              </button>
            </div>

            <div className="admin-kpi-grid">
              <div className="admin-kpi-card">
                <div className="node-spec-label">PROCESSADOR DO NÓ</div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 8 }}>Intel Core i7 (2th Gen)</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 6 }}>
                  {statusData?.cpuCores || 4} Cores / 8 Threads • Otimizado com Virtual Threads
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="node-spec-label">MEMÓRIA RAM & HEAP</div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 8 }}>{ramInfo.totalRamGb || 8.0} GB RAM DDR3</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 6 }}>
                  JVM Heap Alocado: 1GB – 4GB ({ramInfo.jvmPercent || 22}% em uso)
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="node-spec-label">ARMAZENAMENTO PRIMÁRIO</div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 8 }}>SSD Alta Velocidade</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 6 }}>
                  Leitura rápida de índices BM25 / TF-IDF e boot instantâneo
                </div>
              </div>
              <div className="admin-kpi-card">
                <div className="node-spec-label">COFRE COMPRIMIDO 1TB</div>
                <div style={{ fontSize: 18, fontWeight: 800, marginTop: 8 }}>{vaultInfo.savingsRatio || '68.4%'}</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', marginTop: 6 }}>
                  Algoritmo LZ77 + Huffman • {vaultInfo.filesCount || 218} arquivos indexados
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
