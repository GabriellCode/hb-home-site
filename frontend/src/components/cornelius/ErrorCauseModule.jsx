import React, { useState, useEffect } from 'react';
import CorneliusResponseView from './CorneliusResponseView';

const DEFAULT_POSSIBLE_REASONS = [
  'Erro de sintaxe',
  'Dependência ausente',
  'Variável indefinida',
  'Permissão negada',
  'Falha na requisição'
];

const SAMPLE_ERRORS = [
  {
    label: 'Java NullPointerException',
    stack: 'Java 21 / Spring Boot 3',
    text: `java.lang.NullPointerException: Cannot invoke "com.hb.homesite.repository.UserRepository.findByEmail(String)" because "this.userRepository" is null
\tat com.hb.homesite.service.AuthService.authenticate(AuthService.java:47)
\tat com.hb.homesite.controller.AuthController.login(AuthController.java:31)`
  },
  {
    label: 'PostgreSQL Connection Refused',
    stack: 'Spring Boot / PostgreSQL',
    text: `org.postgresql.util.PSQLException: Connection to localhost:5432 refused. Check that the hostname and port are correct and that the postmaster is accepting TCP/IP connections.
\tat org.postgresql.core.v3.ConnectionFactoryImpl.openConnectionImpl(ConnectionFactoryImpl.java:342)
SQLState: 08001`
  },
  {
    label: 'React TypeError',
    stack: 'React 18 / Node.js',
    text: `TypeError: Cannot read properties of undefined (reading 'map')
    at ProjectsSection (src/components/sections/ProjectsSection.jsx:24:18)
    at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:15486:18)`
  },
  {
    label: 'JavaFX Thread Error',
    stack: 'JavaFX 22',
    text: `java.lang.IllegalStateException: Not on FX application thread; currentThread = HttpClient-1-Worker-0
\tat javafx.graphics/com.sun.javafx.tk.Toolkit.checkFxUserThread(Toolkit.java:295)
\tat com.errorcause.desktop.MainController.updateResult(MainController.java:118)`
  }
];

export default function ErrorCauseModule({ nodeMode }) {
  const [subTab, setSubTab] = useState('ANALYZE'); // ANALYZE | HISTORY | KB
  const [errorText, setErrorText] = useState('');
  const [environmentStack, setEnvironmentStack] = useState('Java / Spring Boot / React / PostgreSQL');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [currentAnalysis, setCurrentAnalysis] = useState(null);
  const [copied, setCopied] = useState(false);

  // History
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Knowledge Base
  const [kbEntries, setKbEntries] = useState([]);
  const [kbFilter, setKbFilter] = useState('');
  const [showKbForm, setShowKbForm] = useState(false);
  const [savingKb, setSavingKb] = useState(false);
  const [kbForm, setKbForm] = useState({
    title: '',
    errorType: '',
    errorCode: '',
    stackTag: '',
    keywords: '',
    rootCause: '',
    debugSteps: '',
    verificationChecks: ''
  });

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/v1/errorcause/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadKnowledgeBase = async () => {
    try {
      const res = await fetch('/api/v1/errorcause/knowledge-base');
      if (res.ok) {
        const data = await res.json();
        setKbEntries(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
    loadKnowledgeBase();
  }, []);

  const handleAnalyze = async (e) => {
    e?.preventDefault();
    if (!errorText.trim()) {
      setAnalyzeError('Cole a mensagem de erro ou stack trace antes de iniciar a análise com o Cornelius.');
      return;
    }
    setAnalyzeError('');
    setAnalyzing(true);
    try {
      const res = await fetch('/api/v1/errorcause/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          errorText,
          environmentStack,
          mode: nodeMode === 'LOCAL' ? 'LOCAL' : 'NOTEBOOK'
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setAnalyzeError(data.error || 'Falha ao executar diagnóstico no Cornelius.');
        return;
      }
      setCurrentAnalysis(data);
      setHistory((prev) => [data, ...prev]);
    } catch {
      setAnalyzeError('Erro de comunicação com o backend Spring Boot.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDeleteHistory = async (id) => {
    try {
      await fetch(`/api/v1/errorcause/history/${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((item) => item.id !== id));
      if (currentAnalysis?.id === id) {
        setCurrentAnalysis(null);
      }
    } catch {
      // ignore
    }
  };

  const handleCreateKb = async (e) => {
    e.preventDefault();
    setSavingKb(true);
    try {
      const res = await fetch('/api/v1/errorcause/knowledge-base', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(kbForm)
      });
      if (res.ok) {
        const created = await res.json();
        setKbEntries((prev) => [created, ...prev]);
        setKbForm({
          title: '',
          errorType: '',
          errorCode: '',
          stackTag: '',
          keywords: '',
          rootCause: '',
          debugSteps: '',
          verificationChecks: ''
        });
        setShowKbForm(false);
      }
    } finally {
      setSavingKb(false);
    }
  };

  const handleDeleteKb = async (id) => {
    try {
      await fetch(`/api/v1/errorcause/knowledge-base/${id}`, { method: 'DELETE' });
      setKbEntries((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  const handleCopyDiagnosis = () => {
    if (!currentAnalysis?.corneliusResponse) return;
    navigator.clipboard.writeText(currentAnalysis.corneliusResponse);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const details = currentAnalysis?.details;
  const possibleReasons = currentAnalysis?.possibleReasons?.length
    ? currentAnalysis.possibleReasons
    : DEFAULT_POSSIBLE_REASONS;

  const filteredKb = kbEntries.filter((item) => {
    if (!kbFilter.trim()) return true;
    const q = kbFilter.toLowerCase();
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.errorType || '').toLowerCase().includes(q) ||
      (item.stackTag || '').toLowerCase().includes(q) ||
      (item.keywords || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="ec-workspace">
      {/* SUB-HEADER DO MÓDULO ERRORCAUSE */}
      <div className="ec-subbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="ec-mark" aria-hidden="true">
            <span>&lt;/&gt;</span>
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.01em' }}>
              ErrorCause <span style={{ color: 'rgba(255,255,255,0.45)', fontWeight: 500 }}>// Detecção de Erros via Cornelius.AI</span>
            </div>
            <div style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.52)' }}>
              Parser Estruturado + Cruzamento Base de Erros Local ({kbEntries.length} padrões) + Diagnóstico Cornelius
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="hb-nav-pill"
            style={{
              background: subTab === 'ANALYZE' ? '#ffffff' : 'transparent',
              color: subTab === 'ANALYZE' ? '#000000' : '#ffffff'
            }}
            onClick={() => setSubTab('ANALYZE')}
          >
            Analisar Erro
          </button>
          <button
            type="button"
            className="hb-nav-pill"
            style={{
              background: subTab === 'HISTORY' ? '#ffffff' : 'transparent',
              color: subTab === 'HISTORY' ? '#000000' : '#ffffff'
            }}
            onClick={() => {
              setSubTab('HISTORY');
              loadHistory();
            }}
          >
            Histórico ({history.length})
          </button>
          <button
            type="button"
            className="hb-nav-pill"
            style={{
              background: subTab === 'KB' ? '#ffffff' : 'transparent',
              color: subTab === 'KB' ? '#000000' : '#ffffff'
            }}
            onClick={() => {
              setSubTab('KB');
              loadKnowledgeBase();
            }}
          >
            Base de Erros ({kbEntries.length})
          </button>
        </div>
      </div>

      {/* ====================================================================
          SUB-ABA 1: ANALISAR ERRO (LAYOUT FIEL AO ERRORCAUSE EM MONOCROMÁTICO HB)
          ==================================================================== */}
      {subTab === 'ANALYZE' && (
        <div className="ec-analyze-grid">
          {/* COLUNA PRINCIPAL: INPUT DO LOG + DIAGNÓSTICO DO CORNELIUS */}
          <div className="ec-main-col">
            <form onSubmit={handleAnalyze} className="ec-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <span className="node-spec-label" style={{ marginBottom: 0 }}>
                  COLE O LOG, STACK TRACE OU DESCREVA O ERRO
                </span>
                <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.45)' }}>
                  Nó: {nodeMode === 'LOCAL' ? 'Host Local (Java 21)' : 'Notebook i7-2th • 8GB RAM • SSD'}
                </span>
              </div>

              {/* EXEMPLOS RÁPIDOS */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                {SAMPLE_ERRORS.map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    className="quick-chip"
                    onClick={() => {
                      setErrorText(sample.text);
                      setEnvironmentStack(sample.stack);
                      setAnalyzeError('');
                    }}
                  >
                    Exemplo: {sample.label}
                  </button>
                ))}
              </div>

              <label className="node-spec-label">STACK / AMBIENTE DO PROJETO (OPCIONAL)</label>
              <input
                type="text"
                className="hb-input"
                style={{ marginBottom: 14 }}
                value={environmentStack}
                onChange={(e) => setEnvironmentStack(e.target.value)}
                placeholder="Ex.: Java 21 / Spring Boot / React / PostgreSQL"
              />

              <label className="node-spec-label">MENSAGEM DE ERRO / STACK TRACE</label>
              <textarea
                className="hb-input ec-textarea"
                rows={7}
                value={errorText}
                onChange={(e) => setErrorText(e.target.value)}
                placeholder="Cole aqui o stack trace completo, erro do console, falha SQL ou descreva o comportamento do bug..."
              />

              {analyzeError && (
                <div style={{ border: '1px solid #fff', background: '#1c1212', padding: '10px 14px', fontSize: 12.5, marginBottom: 14 }}>
                  [!] {analyzeError}
                </div>
              )}

              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="submit"
                  className="btn-white-solid"
                  style={{ marginTop: 0, height: 48, padding: '0 26px' }}
                  disabled={analyzing}
                >
                  {analyzing ? 'Cornelius Analisando Log...' : 'Analisar Erro com Cornelius.AI →'}
                </button>
                {errorText && (
                  <button
                    type="button"
                    className="hb-nav-pill"
                    onClick={() => {
                      setErrorText('');
                      setCurrentAnalysis(null);
                      setAnalyzeError('');
                    }}
                  >
                    Limpar
                  </button>
                )}
              </div>
            </form>

            {/* RESULTADO DO CORNELIUS OU ESTADO "AGUARDANDO ANÁLISE" */}
            <div className="ec-panel" style={{ minHeight: 310 }}>
              {!currentAnalysis ? (
                <div className="ec-waiting-state">
                  <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                    <path
                      d="M14 8H38L48 18V54H14V8Z"
                      stroke="rgba(255,255,255,0.65)"
                      strokeWidth="1.8"
                    />
                    <path d="M38 8V18H48" stroke="rgba(255,255,255,0.65)" strokeWidth="1.8" />
                    <path d="M24 28L19 33L24 38" stroke="#ffffff" strokeWidth="1.8" />
                    <path d="M34 28L39 33L34 38" stroke="#ffffff" strokeWidth="1.8" />
                    <path d="M31 26L27 40" stroke="#ffffff" strokeWidth="1.8" />
                    <circle cx="46" cy="46" r="10" fill="#0b0b0b" stroke="#ffffff" strokeWidth="2" />
                    <path d="M53 53L60 60" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
                  </svg>
                  <h3 style={{ fontSize: 19, fontWeight: 800, marginTop: 18, marginBottom: 8 }}>
                    Aguardando análise
                  </h3>
                  <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.58)', maxWidth: 380, textAlign: 'center', lineHeight: 1.55 }}>
                    Envie seu log ou descreva o erro acima para que o <strong>Cornelius.AI</strong> extraia os detalhes técnicos, consulte a Base de Erros Local e monte o passo a passo de depuração.
                  </p>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, paddingBottom: 16, marginBottom: 18, borderBottom: '1px solid var(--border-subtle)' }}>
                    <div>
                      <span className="node-spec-label" style={{ marginBottom: 4 }}>
                        DIAGNÓSTICO CORNELIUS.AI // MÓDULO ERRORCAUSE
                      </span>
                      <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.65)' }}>
                        Motor: <strong>{currentAnalysis.engineUsed}</strong> • {currentAnalysis.timeMs}ms
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className="project-lang-badge">
                        {currentAnalysis.matchedFromKb ? '✓ BASE DE ERROS LOCAL' : 'ANÁLISE GERAL'}
                      </span>
                      <button type="button" className="quick-chip" onClick={handleCopyDiagnosis}>
                        {copied ? '✓ Copiado' : 'Copiar Diagnóstico'}
                      </button>
                    </div>
                  </div>

                  {currentAnalysis.matchedEntries?.length > 0 && (
                    <div style={{ marginBottom: 18, padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border-subtle)' }}>
                      <div className="node-spec-label" style={{ marginBottom: 6 }}>
                        REGISTROS SEMELHANTES ENCONTRADOS NA BASE DE ERROS:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {currentAnalysis.matchedEntries.map((m) => (
                          <span key={m.id} className="project-tag" style={{ color: '#fff', border: '1px solid rgba(255,255,255,0.18)' }}>
                            {m.title} ({m.stackTag}) • Score {m.score}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <CorneliusResponseView text={currentAnalysis.corneliusResponse} />
                </div>
              )}
            </div>
          </div>

          {/* COLUNA LATERAL DIREITA: DETALHES DO ERRO + POSSÍVEIS MOTIVOS */}
          <aside className="ec-side-col">
            <div className="ec-panel">
              <span className="node-spec-label">PARSER ESTRUTURADO</span>
              <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 18 }}>Detalhes do erro</h3>

              <div className="ec-detail-list">
                <div className="ec-detail-row">
                  <span className="ec-detail-key">Tipo:</span>
                  <span className="ec-detail-val">{details?.type || '—'}</span>
                </div>
                <div className="ec-detail-row">
                  <span className="ec-detail-key">Mensagem:</span>
                  <span className="ec-detail-val">{details?.message || '—'}</span>
                </div>
                <div className="ec-detail-row">
                  <span className="ec-detail-key">Arquivo:</span>
                  <span className="ec-detail-val ec-mono">{details?.file || '—'}</span>
                </div>
                <div className="ec-detail-row">
                  <span className="ec-detail-key">Linha:</span>
                  <span className="ec-detail-val ec-mono">{details?.line || '—'}</span>
                </div>
                <div className="ec-detail-row">
                  <span className="ec-detail-key">Código:</span>
                  <span className="ec-detail-val ec-mono">{details?.code || '—'}</span>
                </div>
              </div>
            </div>

            <div className="ec-panel">
              <span className="node-spec-label">HEURÍSTICA DE DIAGNÓSTICO</span>
              <h3 style={{ fontSize: 17, fontWeight: 800, marginBottom: 16 }}>Possíveis motivos</h3>

              <ul className="ec-reasons-list">
                {possibleReasons.map((reason, idx) => (
                  <li key={idx} className="ec-reason-item">
                    <span className="ec-bullet-dot" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}

      {/* ====================================================================
          SUB-ABA 2: HISTÓRICO DE ANÁLISES (POSTGRESQL)
          ==================================================================== */}
      {subTab === 'HISTORY' && (
        <div className="ec-panel" style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <span className="node-spec-label">PERSISTÊNCIA POSTGRESQL // ERROR_ANALYSES</span>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>Histórico de Análises do Cornelius</h3>
            </div>
            <button type="button" className="hb-nav-pill" onClick={loadHistory}>
              {loadingHistory ? 'Atualizando...' : '↻ Atualizar'}
            </button>
          </div>

          {history.length === 0 ? (
            <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.55)' }}>
              Nenhuma análise registrada ainda. Envie um erro na aba &ldquo;Analisar Erro&rdquo; para iniciar o histórico.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {history.map((item) => (
                <div key={item.id} className="warning-card-item" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="project-lang-badge">{item.details?.type || 'Erro'}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.55)' }}>
                        {item.details?.file !== '—' ? `${item.details?.file}:${item.details?.line}` : item.environmentStack || 'Geral'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="quick-chip"
                        onClick={() => {
                          setCurrentAnalysis(item);
                          setErrorText(item.rawError || '');
                          setEnvironmentStack(item.environmentStack || '');
                          setSubTab('ANALYZE');
                        }}
                      >
                        Abrir Diagnóstico ↗
                      </button>
                      <button
                        type="button"
                        className="quick-chip"
                        onClick={() => handleDeleteHistory(item.id)}
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.86)', marginBottom: 6 }}>
                    {item.details?.message}
                  </div>
                  <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.45)' }}>
                    {item.engineUsed} • {item.matchedFromKb ? 'Base de Erros Local' : 'Análise Geral'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          SUB-ABA 3: BASE DE ERROS LOCAL (RAG POSTGRESQL)
          ==================================================================== */}
      {subTab === 'KB' && (
        <div className="ec-panel" style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
            <div>
              <span className="node-spec-label">BASE DE CONHECIMENTO RAG // ERROR_KNOWLEDGE_BASE</span>
              <h3 style={{ fontSize: 18, fontWeight: 800 }}>Base de Erros Local ({kbEntries.length} padrões)</h3>
            </div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                className="hb-input"
                style={{ width: 240, margin: 0, padding: '8px 12px' }}
                placeholder="Filtrar por tipo, stack ou palavra..."
                value={kbFilter}
                onChange={(e) => setKbFilter(e.target.value)}
              />
              <button
                type="button"
                className="btn-white-solid"
                style={{ marginTop: 0, padding: '10px 18px' }}
                onClick={() => setShowKbForm((v) => !v)}
              >
                {showKbForm ? 'Cancelar' : '+ Cadastrar Novo Padrão'}
              </button>
            </div>
          </div>

          {showKbForm && (
            <form
              onSubmit={handleCreateKb}
              style={{
                background: '#0a0a0a',
                border: '1px solid var(--border-mid)',
                padding: 24,
                marginBottom: 24
              }}
            >
              <div className="node-spec-label" style={{ marginBottom: 14 }}>
                ENSINAR NOVO PADRÃO DE ERRO AO CORNELIUS.AI
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                <div>
                  <label className="node-spec-label">TÍTULO DO ERRO *</label>
                  <input
                    className="hb-input"
                    required
                    value={kbForm.title}
                    onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
                    placeholder="Ex.: Timeout no Redis"
                  />
                </div>
                <div>
                  <label className="node-spec-label">TIPO DO ERRO *</label>
                  <input
                    className="hb-input"
                    required
                    value={kbForm.errorType}
                    onChange={(e) => setKbForm({ ...kbForm, errorType: e.target.value })}
                    placeholder="Ex.: RedisConnectionException"
                  />
                </div>
                <div>
                  <label className="node-spec-label">CÓDIGO</label>
                  <input
                    className="hb-input"
                    value={kbForm.errorCode}
                    onChange={(e) => setKbForm({ ...kbForm, errorCode: e.target.value })}
                    placeholder="Ex.: ETIMEDOUT"
                  />
                </div>
                <div>
                  <label className="node-spec-label">STACK</label>
                  <input
                    className="hb-input"
                    value={kbForm.stackTag}
                    onChange={(e) => setKbForm({ ...kbForm, stackTag: e.target.value })}
                    placeholder="Ex.: Java / Spring Boot"
                  />
                </div>
              </div>
              <label className="node-spec-label">PALAVRAS-CHAVE (SEPARADAS POR VÍRGULA)</label>
              <input
                className="hb-input"
                value={kbForm.keywords}
                onChange={(e) => setKbForm({ ...kbForm, keywords: e.target.value })}
                placeholder="redis,timeout,connection refused"
              />
              <label className="node-spec-label">CAUSA RAIZ CONHECIDA *</label>
              <textarea
                className="hb-input"
                rows={2}
                required
                value={kbForm.rootCause}
                onChange={(e) => setKbForm({ ...kbForm, rootCause: e.target.value })}
              />
              <label className="node-spec-label">PASSOS DE DEBUG E CORREÇÃO *</label>
              <textarea
                className="hb-input"
                rows={3}
                required
                value={kbForm.debugSteps}
                onChange={(e) => setKbForm({ ...kbForm, debugSteps: e.target.value })}
              />
              <label className="node-spec-label">O QUE VERIFICAR SE PERSISTIR</label>
              <input
                className="hb-input"
                value={kbForm.verificationChecks}
                onChange={(e) => setKbForm({ ...kbForm, verificationChecks: e.target.value })}
              />
              <button type="submit" className="btn-white-solid" style={{ marginTop: 6 }} disabled={savingKb}>
                {savingKb ? 'Salvando no PostgreSQL...' : 'Salvar na Base de Erros →'}
              </button>
            </form>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
            {filteredKb.map((entry) => (
              <div key={entry.id} className="node-spec-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span className="project-lang-badge">{entry.stackTag}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>
                      {entry.errorType} {entry.errorCode ? `• ${entry.errorCode}` : ''}
                    </span>
                  </div>
                  <h4 style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>{entry.title}</h4>
                  <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.7)', lineHeight: 1.5, marginBottom: 10 }}>
                    {entry.rootCause}
                  </p>
                  <p style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.52)', lineHeight: 1.5 }}>
                    {entry.debugSteps}
                  </p>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.4)' }}>
                    ID #{entry.id}
                  </span>
                  <button type="button" className="quick-chip" onClick={() => handleDeleteKb(entry.id)}>
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
