import React, { useState, useEffect } from 'react';

export default function AdminVaultView({ onNavigate }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('hb_vault_token') || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState(null);

  // Form states for cluster & social config
  const [notebookUrl, setNotebookUrl] = useState('');
  const [localUrl, setLocalUrl] = useState('');
  const [ollamaBaseUrl, setOllamaBaseUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModel, setOllamaModel] = useState('llama3.2:latest');
  const [discordUrl, setDiscordUrl] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  // Form state for new bug report
  const [bugTitle, setBugTitle] = useState('');
  const [bugDetail, setBugDetail] = useState('');
  const [bugSeverity, setBugSeverity] = useState('MEDIUM');

  const fetchOverview = async (activeToken) => {
    const t = activeToken || token;
    if (!t) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin-console/overview', {
        headers: { 'X-HB-Vault-Token': t }
      });
      if (res.status === 401) {
        sessionStorage.removeItem('hb_vault_token');
        setToken('');
        return;
      }
      const data = await res.json();
      setOverview(data);
      if (data.clusterConfig) {
        setNotebookUrl(data.clusterConfig.notebookNodeUrl || '');
        setLocalUrl(data.clusterConfig.localNodeUrl || '');
        setOllamaBaseUrl(data.clusterConfig.ollamaBaseUrl || 'http://127.0.0.1:11434');
        setOllamaModel(data.clusterConfig.ollamaModel || 'llama3.2:latest');
      }
      if (data.socialConfig) {
        setDiscordUrl(data.socialConfig.discordUrl || '');
      }
    } catch {
      setAuthError('Falha ao conectar ao cofre do backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchOverview(token);
    }
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setLoading(true);
    try {
      const res = await fetch('/api/v1/vault-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, scope: 'ADMIN' })
      });
      const data = await res.json();
      if (res.ok && data.authenticated) {
        sessionStorage.setItem('hb_vault_token', data.vaultToken);
        sessionStorage.setItem('hb_sentinel_token', data.vaultToken);
        setToken(data.vaultToken);
      } else {
        setAuthError(data.error || 'Acesso negado pelo núcleo CyberSafety.');
      }
    } catch {
      setAuthError('Erro de comunicação com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaveMessage('Serializando em Java e salvando no PostgreSQL...');
    try {
      const res = await fetch('/api/v1/admin-console/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-HB-Vault-Token': token
        },
        body: JSON.stringify({
          notebookNodeUrl: notebookUrl,
          localNodeUrl: localUrl,
          ollamaBaseUrl,
          ollamaModel,
          discordUrl
        })
      });
      if (res.ok) {
        setSaveMessage('Configurações gravadas via Serialização Java (.ser + PostgreSQL BYTEA)!');
        fetchOverview(token);
      }
    } catch {
      setSaveMessage('Erro ao salvar configurações.');
    }
  };

  const handleResolveBug = async (id) => {
    await fetch('/api/v1/admin-console/bugs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-HB-Vault-Token': token
      },
      body: JSON.stringify({ action: 'RESOLVE', id })
    });
    fetchOverview(token);
  };

  const handleCreateBug = async (e) => {
    e.preventDefault();
    if (!bugTitle.trim()) return;
    await fetch('/api/v1/admin-console/bugs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-HB-Vault-Token': token
      },
      body: JSON.stringify({
        action: 'CREATE',
        code: 'BUG-' + Math.floor(100 + Math.random() * 900),
        title: bugTitle,
        detail: bugDetail || 'Registrado via console administrativo.',
        module: 'HB-Core',
        severity: bugSeverity
      })
    });
    setBugTitle('');
    setBugDetail('');
    fetchOverview(token);
  };

  if (!token) {
    return (
      <div className="vault-screen">
        <div className="vault-container">
          <button className="hb-nav-pill" onClick={() => onNavigate('/')}>
            ← Voltar ao Site Público
          </button>
          <div className="login-box">
            <span className="section-index-label">ACESSO RESTRITO // HB HEAD BLACK</span>
            <h2 className="section-heading-xl" style={{ marginBottom: 12 }}>PAINEL ADMIN</h2>
            <p className="section-body-copy" style={{ fontSize: 13, marginBottom: 28 }}>
              Autenticação criptografada para auditoria de acessos, gerenciamento de bugs e serialização Java.
            </p>
            <form onSubmit={handleLogin}>
              <label className="node-spec-label">OPERADOR ADMIN</label>
              <input
                type="text"
                className="hb-input"
                placeholder="Usuário Admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
              />
              <label className="node-spec-label">CHAVE DE ACESSO</label>
              <input
                type="password"
                className="hb-input"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {authError && (
                <div style={{ color: '#fff', background: '#291414', border: '1px solid #fff', padding: 10, fontSize: 12, marginBottom: 16 }}>
                  [!] {authError}
                </div>
              )}
              <button type="submit" className="btn-white-solid" style={{ width: '100%', marginTop: 8 }} disabled={loading}>
                {loading ? 'Verificando Assinatura...' : 'Entrar no Cofre Admin →'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vault-screen">
      <div className="vault-container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
          <div>
            <span className="section-index-label">CONSOLE DE ENGENHARIA // GABRIELL CAVALCANTI</span>
            <h1 className="section-heading-xl">AUDITORIA DE ACESSOS & PAINEL DE BUGS</h1>
          </div>
          <div className="vault-action-bar">
            <button className="hb-nav-pill" onClick={() => fetchOverview(token)}>
              ↻ Atualizar Telemetria
            </button>
            <button className="hb-nav-pill" onClick={() => onNavigate('/sentinel-warnings')}>
              ⚠ Rota Separada de Warnings ({overview?.pendingWarningsCount ?? 0})
            </button>
            <button
              className="hb-nav-pill"
              onClick={() => {
                sessionStorage.removeItem('hb_vault_token');
                setToken('');
              }}
            >
              Encerrar Sessão
            </button>
          </div>
        </div>

        {/* NOTIFICAÇÃO DE WARNINGS (ACESSADOS POR OUTRO CAMINHO) */}
        {overview?.pendingWarningsCount > 0 && (
          <div className="warning-banner-toast">
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.15em', marginBottom: 4 }}>
                [!] NOTIFICAÇÃO DE WARNINGS SILENCIOSOS DETECTADOS ({overview.pendingWarningsCount} PENDENTES)
              </div>
              <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.82)' }}>
                Foram detectados comportamentos anômalos que parecem não ser bugs (retornaram HTTP 200 OK). Acesse pelo caminho exclusivo <code>/sentinel-warnings</code> para inspecionar.
              </div>
            </div>
            <button className="btn-explore-visao" style={{ height: 42, minWidth: 210 }} onClick={() => onNavigate('/sentinel-warnings')}>
              Abrir /sentinel-warnings ↗
            </button>
          </div>
        )}

        {/* KPIs DE ESCALABILIDADE & POSTGRESQL */}
        <div className="admin-kpi-grid">
          <div className="admin-kpi-card">
            <div className="node-spec-label">MOTOR POSTGRESQL (JAVA)</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>{overview?.databaseEngine || 'PostgreSQL 18'}</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
              Sanitização & Criptografia AES-256 via Java
            </div>
          </div>
          <div className="admin-kpi-card">
            <div className="node-spec-label">CAPACIDADE DE ESCALA</div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--font-mono)', marginTop: 6 }}>
              10 → 500.000
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
              Java 21 Virtual Threads Ativas • Sessões: {overview?.scalability?.currentActiveSessions ?? 1}
            </div>
          </div>
          <div className="admin-kpi-card">
            <div className="node-spec-label">REQUISIÇÕES AUDITADAS</div>
            <div style={{ fontSize: 22, fontWeight: 800, fontFamily: 'var(--font-mono)', marginTop: 6 }}>
              {overview?.scalability?.totalRequestsServed ?? 0}
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
              Pico Simultâneo: {overview?.scalability?.peakConcurrentSessions ?? 12} usuários
            </div>
          </div>
          <div className="admin-kpi-card">
            <div className="node-spec-label">SERIALIZAÇÃO JAVA (.SER + BYTEA)</div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--font-mono)', marginTop: 6 }}>
              {overview?.serializedPackets?.length ?? 2} Pacotes Ativos
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 6 }}>
              ObjectInputFilter + AES-256-GCM Blindado
            </div>
          </div>
        </div>

        <div className="admin-panel-grid">
          {/* TABELA DE ACESSOS EM TEMPO REAL */}
          <div style={{ background: '#101010', border: '1px solid var(--border-subtle)', padding: 28 }}>
            <span className="section-index-label">AUDITORIA POSTGRESQL // ACCESS_LOGS</span>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 18 }}>REGISTRO DE ACESSOS RECENTES</h3>
            <div style={{ overflowX: 'auto', maxHeight: 420 }}>
              <table className="hb-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>IP Mascarado (SHA-256)</th>
                    <th>Rota</th>
                    <th>Método</th>
                    <th>Status</th>
                    <th>Latência</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.accessLogs || []).map((log) => (
                    <tr key={log.id}>
                      <td>#{log.id}</td>
                      <td>{log.ipMasked}</td>
                      <td>{log.path}</td>
                      <td>{log.method}</td>
                      <td>{log.statusCode}</td>
                      <td>{log.latencyMs}ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* CONFIGURAÇÃO DO NOTEBOOK CORNELIUS (i7 2th, 8GB RAM, SSD) & SERIALIZAÇÃO */}
          <div style={{ background: '#101010', border: '1px solid var(--border-subtle)', padding: 28 }}>
            <span className="section-index-label">SERIALIZAÇÃO NATIVA JAVA // SMALL DATA VAULT</span>
            <h3 style={{ fontSize: 18, fontWeight: 800, marginBottom: 18 }}>PONTE CORNELIUS & CANAIS</h3>
            <form onSubmit={handleSaveConfig}>
              <label className="node-spec-label">ENDEREÇO DO NOTEBOOK CORNELIUS (i7 2th • 8GB RAM • SSD)</label>
              <input
                type="text"
                className="hb-input"
                value={notebookUrl}
                onChange={(e) => setNotebookUrl(e.target.value)}
                placeholder="http://192.168.1.7:8080"
              />
              <label className="node-spec-label">ENDEREÇO CORNELIUS NESTA MÁQUINA (FALLBACK LOCAL)</label>
              <input
                type="text"
                className="hb-input"
                value={localUrl}
                onChange={(e) => setLocalUrl(e.target.value)}
                placeholder="http://127.0.0.1:8080"
              />
              <label className="node-spec-label">OLLAMA LOCAL / ERRORCAUSE (URL)</label>
              <input
                type="text"
                className="hb-input"
                value={ollamaBaseUrl}
                onChange={(e) => setOllamaBaseUrl(e.target.value)}
                placeholder="http://127.0.0.1:11434"
              />
              <label className="node-spec-label">MODELO OLLAMA (ERRORCAUSE)</label>
              <input
                type="text"
                className="hb-input"
                value={ollamaModel}
                onChange={(e) => setOllamaModel(e.target.value)}
                placeholder="llama3.2:latest"
              />
              <label className="node-spec-label">LINK DE CONVITE DO DISCORD OFICIAL</label>
              <input
                type="text"
                className="hb-input"
                value={discordUrl}
                onChange={(e) => setDiscordUrl(e.target.value)}
                placeholder="https://discord.gg/..."
              />
              <button type="submit" className="btn-explore-visao" style={{ width: '100%' }}>
                Serializar e Salvar no Backend ↗
              </button>
              {saveMessage && (
                <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', marginTop: 12, color: '#fff' }}>
                  {saveMessage}
                </div>
              )}
            </form>

            <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid var(--border-subtle)' }}>
              <div className="node-spec-label" style={{ marginBottom: 10 }}>PACOTES SERIALIZADOS EM JAVA (BYTEA):</div>
              {(overview?.serializedPackets || []).map((pkt) => (
                <div key={pkt.key} style={{ fontSize: 12, fontFamily: 'var(--font-mono)', marginBottom: 6, color: 'rgba(255,255,255,0.75)' }}>
                  • <strong>{pkt.key}</strong> — {pkt.serializedBytes} bytes | SHA256: {pkt.checksum}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* PAINEL DE BUGS CONFIRMADOS */}
        <div style={{ background: '#101010', border: '1px solid var(--border-subtle)', padding: 28, marginTop: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, marginBottom: 20 }}>
            <div>
              <span className="section-index-label">RASTREAMENTO DE FALHAS // BUG_REPORTS</span>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>PAINEL DE BUGS & ERROS DE EXECUÇÃO</h3>
            </div>
          </div>

          <div className="admin-bugs-grid">
            <div>
              {(overview?.bugs || []).map((b) => (
                <div key={b.id} className="warning-card-item" style={{ borderLeftColor: b.status === 'RESOLVED' ? '#555' : '#fff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700 }}>
                      [{b.code}] {b.title}
                    </span>
                    <span className="project-lang-badge">{b.status} • {b.severity}</span>
                  </div>
                  <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.72)', marginBottom: 12 }}>{b.detail}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>
                      Módulo: {b.module}
                    </span>
                    {b.status !== 'RESOLVED' && (
                      <button className="quick-chip" onClick={() => handleResolveBug(b.id)}>
                        ✓ Marcar como Resolvido
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateBug} style={{ background: '#0b0b0b', padding: 22, border: '1px solid var(--border-subtle)' }}>
              <div className="node-spec-label" style={{ marginBottom: 12 }}>REGISTRAR NOVO BUG MANUAL</div>
              <input
                type="text"
                className="hb-input"
                placeholder="Título do Bug"
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
              />
              <input
                type="text"
                className="hb-input"
                placeholder="Detalhes técnicos sanitizados"
                value={bugDetail}
                onChange={(e) => setBugDetail(e.target.value)}
              />
              <select
                className="hb-input"
                value={bugSeverity}
                onChange={(e) => setBugSeverity(e.target.value)}
              >
                <option value="LOW">Severidade: LOW</option>
                <option value="MEDIUM">Severidade: MEDIUM</option>
                <option value="HIGH">Severidade: HIGH</option>
              </select>
              <button type="submit" className="btn-explore-visao" style={{ width: '100%' }}>
                Registrar Bug no PostgreSQL
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
