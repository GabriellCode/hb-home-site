# HB / HEAD BLACK — Site Oficial & Ecossistema Cornelius.AI

Plataforma corporativa **Preto e Branco** inspirada na fluidez do **Google Antigravity** (`https://antigravity.google/`) e fiel ao layout oficial da **HB / Head Black**, integrando **React/Node.js**, **Java 21 com Spring Boot 3.4**, **PostgreSQL** e **Serialização Nativa do Java**.

---

## 🚀 Funcionalidades Implementadas

1. **Visual Fiel & Animações Fluidas Estilo Antigravity (60fps)**:
   - Primeira dobra (*Hero*) idêntica ao design de referência (`HB / HEAD BLACK — UMA NOVA PERSPECTIVA`), com reflexo monocromático do lago, grid arquitetônico e anéis orbitais concêntricos.
   - Campo interativo de partículas anti-gravidade em HTML5 Canvas (`AntigravityCanvas.jsx`) acelerado por hardware.
   - Giroscópio Orbital `HB` interativo na seção `01 / VISÃO — PENSAR FORA DA ÓRBITA.`
   - Cards arquitetônicos em `02 / ESSÊNCIA — NOSSO IMPULSO.` (*Perspectiva*, *Atitude*, *Movimento*) e banner panorâmico em `03 / UNIVERSO — O FUTURO NÃO TEM MOLDE.`

2. **Acesso ao Cornelius.AI (Local ou no Notebook Secundário i7 2th, 8GB RAM, SSD)**:
   - Conectado via proxy reverso opaco no Spring Boot (`CorneliusGatewayService.java`) ao repositório oficial [`GabriellCode/Cornelius-AI`](https://github.com/GabriellCode/Cornelius-AI).
   - Suporta alternância e failover automático entre o **Notebook Dedicado (Intel Core i7 2ª Geração, 8GB RAM, SSD)** e a máquina local na porta `8080`, sem expor IPs internos ou chaves de API no navegador.

3. **Projetos Base**:
   - Catálogo persistido no PostgreSQL e tratado pelo Java com os projetos de `@GabriellCode`: **Cornelius.AI**, **HbDeskHelp**, **API-GATPAG**, **ProjetoLavaAgora**, **Accor-Site** e **Form-Components**.

4. **Quem Somos**:
   - Apresentação executiva e técnica de **Gabriell Cavalcanti** (`GabriellCode` no GitHub) — **Fundador, CEO, Programador, Brasileiro**.

5. **Encaminhamento Oficial para Redes & Comunidade**:
   - **Discord Oficial** (Botão preparado com modal e link dinâmico editável no Painel Admin via serialização Java).
   - **Instagram HB Head Black**: [`@hb.headblack`](https://www.instagram.com/hb.headblack/)
   - **Instagram Cornelius AI**: [`@corneliusai.1`](https://www.instagram.com/corneliusai.1/)
   - **WhatsApp Direto**: `(81) 99142-2131` (`https://wa.me/5581991422131`)

6. **Painel Admin (`/hb-admin`) + Caminho Separado para Warnings (`/sentinel-warnings`)**:
   - **Painel Admin (`/hb-admin`)**:
     - Usuário padrão: `gabriell` | Senha padrão: `HB@HeadBlack2026` (configuráveis via variáveis de ambiente `HB_ADMIN_USER` e `HB_ADMIN_PASS`).
     - Exibe auditoria de acessos em tempo real (IP mascarado SHA-256, rota, latência, status), painel de bugs e configuração do IP do notebook Cornelius e link do Discord.
   - **Caminho Separado de Warnings (`/sentinel-warnings`)**:
     - Chave de acesso: `CORNELIUS-SENTINEL-2026` (ou a própria senha de Admin).
     - Exclusivo para **erros que parecem não ser bugs** (anomalias silenciosas que retornam HTTP 200 OK mas apresentam oscilação de latência no notebook i7-2th, transição de fallback da IA, divergência de checksum de serialização ou tentativa de abrir o Inspecionar do navegador), notificando o Admin por meio de um **Warning Banner** em tempo real.

7. **Banco de Dados PostgreSQL + Serialização Nativa do Java + Escalabilidade (10 a 500.000 simultâneos)**:
   - **Tratamento de Dados via Java (`DataTreatmentService.java`)**: Sanitização contra XSS/SQLi, anonimização SHA-256 e criptografia `AES-256-GCM` antes de gravar no PostgreSQL.
   - **Serialização Nativa Java (`JavaSerializationVault.java`)**: Dados pequenos (links sociais, estado do cluster Cornelius, contadores rápidos) são serializados via `ObjectOutputStream` com whitelist de segurança `ObjectInputFilter`, criptografados com `AES-256-GCM` e salvos tanto em `backend/data/hb_small_vault.ser` quanto na coluna `BYTEA` da tabela `serialized_packets` no PostgreSQL.
   - **Alta Escalabilidade**: Java 21 Virtual Threads (`spring.threads.virtual.enabled=true`) + HikariCP + Rate Limiting não-bloqueante em memória.

---

## 🌐 Como Publicar na Hostinger (VPS ou Cloud)

1. Gere o build ofuscado de produção do Frontend (sem sourcemaps):
   ```bash
   cd frontend
   npm install
   npm run build
   ```
2. Copie o conteúdo de `frontend/dist/*` para `backend/src/main/resources/static/` (ou sirva via Nginx na Hostinger apontando `/api` para `http://127.0.0.1:8085`).
3. Compile o pacote JAR de produção do Spring Boot:
   ```bash
   cd backend
   ./mvnw clean package -DskipTests
   java -Xms512m -Xmx4096m -jar target/hb-home-site-backend-1.0.0.jar
   ```
