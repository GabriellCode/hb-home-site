import React, { useState, useEffect } from 'react';

/**
 * Rota Separada Exclusiva (/sentinel-warnings) para Warnings de Anomalias Silenciosas:
 * "erros que parecem nao ser bugs, porem serao notificados por meio de um Warning (onde sera acessado por outro caminho)"
 */
export default function SentinelWarningsView({ onNavigate }) {
  const [token, setToken] = useState(
    () => sessionStorage.getItem('hb_sentinel_token') || sessionStorage.getItem('hb_vault_token') || ''
  );
  const [username, setUsername] = useState('gabriell');
  const [sentinelKey, setSentinelKey] = useState('');
  const [error, setError] = useState('');
  const [feed, setFeed] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [toastAlert, setToastAlert] = useState(null);

  const loadWarnings = async (activeToken) => {
    const t = activeToken || token;
    if (!t) return;
    try {
      const res = await fetch('/api/v1/sentinel-warnings/feed', {
        headers: { 'X-HB-Sentinel-Token': t }
      });
      if (res.status === 401) {
        sessionStorage.removeItem('hb_sentinel_token');
        setToken('');
        return;
      }
      const data = await res.json();
      setFeed(data);
      if (data.unacknowledgedCount > 0 && data.warnings?.length > 0) {
        const latest = data.warnings.find((w) => !w.acknowledged);
        if (latest) {
          setToastAlert(latest);
        }
      }
    } catch {
      setError('Falha ao consultar o túnel Sentinel Warnings.');
    }
  };

  useEffect(() => {
    if (token) {
      loadWarnings(token);
    }
  }, [token]);

  const handleSentinelAuth = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch('/api/v1/vault-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          password: sentinelKey,
          scope: 'SENTINEL'
        })
      });
      const data = await res.json();
      if (res.ok && data.authenticated) {
        sessionStorage.setItem('hb_sentinel_token', data.sentinelToken);
        setToken(data.sentinelToken);
      } else {
        setError('Chave Sentinel inválida.');
      }
    } catch {
      setError('Erro de conexão com o túnel Sentinel.');
    }
  };

  const handleAcknowledge = async (id) => {
    await fetch('/api/v1/sentinel-warnings/ack', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-HB-Sentinel-Token': token
      },
      body: JSON.stringify({ id })
    });
    if (toastAlert && toastAlert.id === id) {
      setToastAlert(null);
    }
    loadWarnings(token);
  };

  const handleSimulateWarning = async () => {
    setSimulating(true);
    try {
      await fetch('/api/v1/sentinel-warnings/simulate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-HB-Sentinel-Token': token
        },
        body: JSON.stringify({
          summary:
            'Anomalia Silenciosa Detectada: Resposta HTTP 200 OK com desvio de tempo de serialização no Notebook i7-2th (8GB RAM / SSD)'
        })
      });
      await loadWarnings(token);
    } finally {
      setSimulating(false);
    }
  };

  if (!token) {
    return (
      <div className="vault-screen">
        <div className="vault-container">
          <button className="hb-nav-pill" onClick={() => onNavigate('/')}>
            ← Voltar ao Início
          </button>
          <div className="login-box">
            <span className="section-index-label">ROTA SEPARADA // SENTINEL WARNING TUNNEL</span>
            <h2 className="section-heading-xl" style={{ marginBottom: 12 }}>CANAL DE WARNINGS</h2>
            <p className="section-body-copy" style={{ fontSize: 13, marginBottom: 24 }}>
              Caminho exclusivo para monitorar <strong>erros que parecem não ser bugs</strong> (anomalias silenciosas de latência, fallback de IA no notebook i7 2th, ou inspeção de cliente).
            </p>
            <form onSubmit={handleSentinelAuth}>
              <label className="node-spec-label">OPERADOR</label>
              <input
                type="text"
                className="hb-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <label className="node-spec-label">CHAVE SENTINEL OU SENHA ADMIN</label>
              <input
                type="password"
                className="hb-input"
                placeholder="CORNELIUS-SENTINEL-2026 ou Senha Admin"
                value={sentinelKey}
                onChange={(e) => setSentinelKey(e.target.value)}
              />
              {error && (
                <div style={{ color: '#fff', border: '1px solid #fff', padding: 10, fontSize: 12, marginBottom: 14 }}>
                  [!] {error}
                </div>
              )}
              <button type="submit" className="btn-white-solid" style={{ width: '100%', marginTop: 8 }}>
                Desbloquear Caminho de Warnings →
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
            <span className="section-index-label">CAMINHO EXCLUSIVO // /SENTINEL-WARNINGS</span>
            <h1 className="section-heading-xl">MONITOR DE WARNINGS (ANOMALIAS QUE PARECEM NÃO SER BUGS)</h1>
          </div>
          <div className="vault-action-bar">
            <button className="hb-nav-pill" onClick={handleSimulateWarning} disabled={simulating}>
              {simulating ? 'Gerando Warning...' : '⚡ Simular Anomalia Silenciosa'}
            </button>
            <button className="hb-nav-pill" onClick={() => onNavigate('/hb-admin')}>
              Ir para Painel Admin (/hb-admin)
            </button>
            <button className="hb-nav-pill" onClick={() => onNavigate('/')}>
              Voltar ao Site
            </button>
          </div>
        </div>

        {/* TOAST DE NOTIFICAÇÃO DE WARNING EM TEMPO REAL */}
        {toastAlert && (
          <div className="warning-banner-toast">
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.16em', marginBottom: 4 }}>
                [WARNING NOTIFICADO EM TEMPO REAL] • CÓDIGO: {toastAlert.warningCode} • SCORE DE ANOMALIA: {toastAlert.anomalyScore}/99
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{toastAlert.summary}</div>
              <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.75)' }}>
                <strong>Por que parece não ser bug:</strong> {toastAlert.seemingNormalReason}
              </div>
            </div>
            <button className="quick-chip" onClick={() => handleAcknowledge(toastAlert.id)}>
              ✓ Confirmar Leitura do Warning
            </button>
          </div>
        )}

        <div>
          {(feed?.warnings || []).map((w) => (
            <div
              key={w.id}
              className="warning-card-item"
              style={{
                opacity: w.acknowledged ? 0.62 : 1,
                borderLeftWidth: w.acknowledged ? 1 : 4
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <span className="project-lang-badge">WARNING // {w.warningCode}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.6)' }}>
                    Categoria: {w.category}
                  </span>
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                  Anomaly Score: <strong>{w.anomalyScore}/99</strong> • {w.acknowledged ? 'RECONHECIDO' : 'ATIVO'}
                </div>
              </div>

              <h3 style={{ fontSize: 16, fontWeight: 800, marginBottom: 10 }}>{w.summary}</h3>

              <div className="warning-detail-grid">
                <div>
                  <div className="node-spec-label">POR QUE PARECE NÃO SER UM BUG (COMPORTAMENTO APARENTE)</div>
                  <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.82)', lineHeight: 1.5 }}>
                    {w.seemingNormalReason}
                  </div>
                </div>
                <div>
                  <div className="node-spec-label">DIAGNÓSTICO PROFUNDO DO MOTOR JAVA / CORNELIUS</div>
                  <div style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.72)', lineHeight: 1.5 }}>
                    {w.technicalTrace}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.42)' }}>
                  Timestamp: {w.createdAt}
                </span>
                {!w.acknowledged && (
                  <button className="quick-chip" onClick={() => handleAcknowledge(w.id)}>
                    ✓ Marcar Warning como Verificado
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
