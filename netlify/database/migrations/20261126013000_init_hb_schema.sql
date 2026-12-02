-- HB / HEAD BLACK — Schema Inicial PostgreSQL (Netlify Database)
-- Paridade completa com PostgresDatabaseManager.java

CREATE TABLE IF NOT EXISTS access_logs (
  id BIGSERIAL PRIMARY KEY,
  ip_masked VARCHAR(80) NOT NULL,
  ip_encrypted TEXT NOT NULL,
  path VARCHAR(255) NOT NULL,
  method VARCHAR(16) NOT NULL,
  user_agent VARCHAR(255),
  status_code INT NOT NULL,
  latency_ms BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bug_reports (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL,
  title VARCHAR(180) NOT NULL,
  detail_sanitized TEXT NOT NULL,
  module VARCHAR(80) NOT NULL,
  severity VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS silent_warnings (
  id BIGSERIAL PRIMARY KEY,
  warning_code VARCHAR(48) NOT NULL,
  category VARCHAR(64) NOT NULL,
  summary VARCHAR(220) NOT NULL,
  technical_trace TEXT NOT NULL,
  seeming_normal_reason TEXT NOT NULL,
  anomaly_score INT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects_catalog (
  id BIGSERIAL PRIMARY KEY,
  slug VARCHAR(80) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  tagline VARCHAR(220) NOT NULL,
  description TEXT NOT NULL,
  language VARCHAR(64) NOT NULL,
  github_url VARCHAR(255) NOT NULL,
  architecture_tags VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL
);

CREATE TABLE IF NOT EXISTS serialized_packets (
  packet_key VARCHAR(120) PRIMARY KEY,
  payload_bytes BYTEA NOT NULL,
  checksum_sha256 VARCHAR(80) NOT NULL,
  byte_size INT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_logs_created_at ON access_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bug_reports_created_at ON bug_reports (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_silent_warnings_ack ON silent_warnings (acknowledged, created_at DESC);

-- Seed Projetos Base (@GabriellCode)
INSERT INTO projects_catalog (slug, name, tagline, description, language, github_url, architecture_tags, sort_order)
VALUES
  (
    'meu-comercio',
    'Meu Comércio',
    'E-commerce & Gestão Comercial',
    'Plataforma web completa voltada para vendas online, organização de catálogo de produtos e gestão comercial, exemplificando nossa entrega em soluções de e-commerce ágeis e orientadas à conversão.',
    'E-commerce / Web',
    'https://github.com/GabriellCode',
    'E-commerce • Catálogo • Gestão Comercial • Alta Conversão',
    1
  ),
  (
    'hb-desk-help',
    'HbDeskHelp',
    'SaaS & Suporte Técnico',
    'Sistema de help desk e gerenciamento de chamados técnicos, ilustrando a construção de plataformas SaaS robustas focadas em produtividade e fluxo de atendimento estruturado.',
    'Java / SaaS',
    'https://github.com/GabriellCode/HbDeskHelp',
    'SaaS • Help Desk • Java • Produtividade',
    2
  ),
  (
    'cornelius-ai',
    'Cornelius-AI',
    'Automação & Inteligência Artificial',
    'Assistente inteligente e solução de automação integrada, refletindo nossa capacidade de incorporar inteligência artificial e automação moderna a produtos digitais.',
    'Java 21 / IA',
    'https://github.com/GabriellCode/Cornelius-AI',
    'Inteligência Artificial • Automação • Java 21 • RAG Local',
    3
  ),
  (
    'desafio-planos-de-aula',
    'Desafio Planos de Aula',
    'Plataforma Web & EdTech',
    'Aplicação full-stack de gestão educacional com sistema de recomendações inteligentes, demonstrando experiência no desenvolvimento de plataformas web dinâmicas com foco em usabilidade e banco de dados relacional.',
    'Full-Stack / EdTech',
    'https://github.com/GabriellCode/Desafio-Planos-de-aula',
    'EdTech • Full-Stack • Recomendações • Banco Relacional',
    4
  ),
  (
    'constituicao-inteligente',
    'Constituição Inteligente',
    'Portal de Conteúdo & Busca Estruturada',
    'Plataforma web desenvolvida para consulta rápida e navegação intuitiva de conteúdo jurídico, comprovando nossa expertise na arquitetura de portais de conteúdo, blogs e sistemas de busca eficiente.',
    'Portal / Search',
    'https://github.com/GabriellCode',
    'Portal Jurídico • Busca Estruturada • SEO • UX Intuitiva',
    5
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  tagline = EXCLUDED.tagline,
  description = EXCLUDED.description,
  language = EXCLUDED.language,
  github_url = EXCLUDED.github_url,
  architecture_tags = EXCLUDED.architecture_tags,
  sort_order = EXCLUDED.sort_order;

-- Seed Bugs Iniciais
INSERT INTO bug_reports (code, title, detail_sanitized, module, severity, status)
SELECT 'ERR-NODE-8080',
       'Timeout de Handshake Inicial no Túnel Remoto do Notebook Secundário',
       'Quando o notebook dedicado (Intel Core i7 2th Gen, 8GB RAM, SSD) entra em modo de suspensão profunda do SO, o primeiro pacote TCP na porta 8080 pode exceder 2500ms antes do Wake-on-LAN.',
       'Cornelius-Bridge',
       'MEDIUM',
       'MONITORING'
WHERE NOT EXISTS (SELECT 1 FROM bug_reports WHERE code = 'ERR-NODE-8080');

INSERT INTO bug_reports (code, title, detail_sanitized, module, severity, status)
SELECT 'SEC-CSP-002',
       'Bloqueio Preventivo de Script Inline Externo via Content-Security-Policy',
       'Extensão de navegador de terceiros tentou injetar script de telemetria no DOM; bloqueado automaticamente pelo cabeçalho CyberSafety CSP.',
       'CyberSafety-Shield',
       'LOW',
       'RESOLVED'
WHERE NOT EXISTS (SELECT 1 FROM bug_reports WHERE code = 'SEC-CSP-002');

-- Seed Silent Warnings Iniciais
INSERT INTO silent_warnings (warning_code, category, summary, technical_trace, seeming_normal_reason, anomaly_score, acknowledged)
SELECT 'WARN-SILENT-I7-HEAP',
       'HARDWARE_DRIFT_NON_FATAL',
       'Oscilação de GC no Notebook Cornelius (i7 2th Gen • 8GB RAM • SSD) com HTTP 200 OK',
       'Node i7-2th respondeu HTTP 200 OK em /api/chat, porém o tempo de inferência subiu de 420ms para 1.890ms devido à realocação de JVM Heap (1GB -> 3.2GB) durante indexação RAG BM25.',
       'Parece não ser um bug pois a resposta JSON chegou íntegra ao cliente (status 200), mas indica pressão térmica/memória no notebook secundário.',
       68,
       FALSE
WHERE NOT EXISTS (SELECT 1 FROM silent_warnings WHERE warning_code = 'WARN-SILENT-I7-HEAP');

INSERT INTO silent_warnings (warning_code, category, summary, technical_trace, seeming_normal_reason, anomaly_score, acknowledged)
SELECT 'WARN-SILENT-SERIAL-SYNC',
       'JAVA_SERIALIZATION_SHADOW',
       'Desserialização com Revalidação de Checksum em Pacote de Sessão',
       'Vault validou integridade SHA-256 em 0.4ms; sincronização concluída entre cache em memória e coluna BYTEA no PostgreSQL (Netlify Database).',
       'O sistema corrigiu automaticamente usando o snapshot mais recente sem gerar exceção, porém sinaliza concorrência de escrita em alta carga.',
       54,
       FALSE
WHERE NOT EXISTS (SELECT 1 FROM silent_warnings WHERE warning_code = 'WARN-SILENT-SERIAL-SYNC');

INSERT INTO silent_warnings (warning_code, category, summary, technical_trace, seeming_normal_reason, anomaly_score, acknowledged)
SELECT 'WARN-SILENT-FALLBACK-LLM',
       'AI_PROVIDER_SILENT_SWITCH',
       'Transição Silenciosa Gemini API -> Ollama Local / Butler Edge',
       'O Cornelius respondeu normalmente ao usuário mantendo a persona de mordomo, mas utilizou o motor local/fallback por latência momentânea na rede externa.',
       'Para o usuário final a conversa fluiu sem erro aparente, porém o administrador deve saber que o provedor primário oscilou.',
       75,
       FALSE
WHERE NOT EXISTS (SELECT 1 FROM silent_warnings WHERE warning_code = 'WARN-SILENT-FALLBACK-LLM');
