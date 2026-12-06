import { getStore } from "@netlify/blobs";
import { GoogleGenAI } from "@google/genai";

const ERRORCAUSE_AI_MODELS = [
  "gemini-flash-latest",
  "gemini-3.8-flash",
  "gemini-flash-lite-latest",
];

function hasErrorCauseGeminiCredentials(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GEMINI_BASE_URL ||
      (typeof Netlify !== "undefined" &&
        (Netlify.env.get("GEMINI_API_KEY") || Netlify.env.get("GOOGLE_GEMINI_BASE_URL")))
  );
}

async function generateErrorCauseAiDiagnosis(prompt: string): Promise<{ text: string; model: string } | null> {
  if (!hasErrorCauseGeminiCredentials()) return null;
  const genAI = new GoogleGenAI({});
  for (const model of ERRORCAUSE_AI_MODELS) {
    try {
      const result = await genAI.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.3,
          maxOutputTokens: 1200,
        },
      });
      const text = result.text?.trim();
      if (text) return { text, model };
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export interface ErrorKnowledgeItem {
  id: number;
  title: string;
  errorType: string;
  errorCode: string;
  stackTag: string;
  keywords: string;
  rootCause: string;
  debugSteps: string;
  verificationChecks: string;
  createdAt: string;
}

export interface ErrorAnalysisItem {
  id: number;
  rawError: string;
  environmentStack: string;
  details: {
    type: string;
    message: string;
    file: string;
    line: string;
    code: string;
  };
  possibleReasons: string[];
  matchedFromKb: boolean;
  matchedKbSummary: string;
  matchedEntries: Array<{
    id: number;
    title: string;
    errorType: string;
    stackTag: string;
    score: number;
  }>;
  corneliusResponse: string;
  engineUsed: string;
  nodeExecuted: string;
  liveLlm: boolean;
  timeMs: number;
  createdAt: string;
}

interface ErrorCauseStoreState {
  nextKbId: number;
  nextAnalysisId: number;
  knowledgeBase: ErrorKnowledgeItem[];
  history: ErrorAnalysisItem[];
}

const DEFAULT_REASONS = [
  "Erro de sintaxe",
  "Dependência ausente",
  "Variável indefinida",
  "Permissão negada",
  "Falha na requisição",
];

export const CORNELIUS_ERRORCAUSE_PROMPT_TEMPLATE = `Você é um assistente técnico especialista em depuração e diagnóstico de software.
Sua tarefa é analisar uma mensagem de erro ou stack trace enviada pelo usuário, cruzar apenas com registros realmente relevantes da base de erros local e explicar a causa provável e como investigar/corrigir.

REGRAS ESTRITAS:
1. Use "REGISTROS DA BASE DE ERROS" apenas quando houver correspondência clara com o erro, a stack/linguagem e o contexto do problema.
2. Ignore completamente qualquer registro da base que seja de outra linguagem, framework ou contexto diferente, ou que tenha baixa relação com o erro atual — nunca os cite como alternativa ou verificação.
3. Se nenhum registro da base for relevante ou suficiente, informe isso explicitamente em vez de inventar causas, arquivos, versões ou soluções específicas.
4. Não invente nomes de classes, variáveis, configurações ou caminhos que não estejam no erro ou nos registros relevantes recuperados.
5. Seja objetivo, claro e prático. Priorize hipóteses mais prováveis primeiro e liste apenas os pontos essenciais quando houver ambiguidade.

FORMATO DE RESPOSTA:
- **Resumo do erro:** o que aconteceu em linguagem direta.
- **Causa provável:** por que isso ocorre (indicando se veio da base de erros ou de análise geral).
- **Como debugar e resolver:** passos práticos e ordenados para isolar e corrigir o problema.
- **O que verificar se persistir:** checagens rápidas para confirmar o cenário.

---
CONTEXTO DO PROJETO / AMBIENTE (se disponível):
{{AMBIENTE_OU_STACK}}

REGISTROS SIMILARES DA BASE DE ERROS (já filtrados por relevância):
{{BASE_DE_ERROS_RECUPERADA}}

MENSAGEM DE ERRO / LOG DO USUÁRIO:
{{MENSAGEM_DE_ERRO}}`;

function detectEcosystem(lowerErr: string, lowerStack: string): string {
  if (lowerErr.includes("javafx") || lowerErr.includes("openjfx") || lowerErr.includes("fx application thread")) return "JAVAFX";
  if (lowerErr.includes("psqlexception") || lowerErr.includes("postgresql") || lowerErr.includes("sqlstate")) return "POSTGRES";
  if (lowerErr.includes("traceback (most recent call last)") || lowerErr.includes('.py", line')) return "PYTHON";
  if (lowerErr.includes(".jsx:") || lowerErr.includes(".tsx:") || lowerErr.includes(".js:") || lowerErr.includes("node_modules") || lowerErr.includes("cannot read properties of") || lowerErr.includes("cannot find module")) return "JS_NODE";
  if (lowerErr.includes(".java:") || lowerErr.includes("java.lang.") || lowerErr.includes("org.springframework")) return "JAVA_SPRING";
  if (lowerErr.includes("ollama") || lowerErr.includes("11434")) return "OLLAMA";
  if (lowerStack.includes("python") && !lowerStack.includes("java")) return "PYTHON";
  return "ANY";
}

function isCompatibleEcosystem(detected: string, stackTag: string, lowerErr: string): boolean {
  const tag = (stackTag || "").toLowerCase();
  if (detected === "ANY" || !tag || tag.includes("geral")) return true;
  switch (detected) {
    case "JAVAFX":
      return tag.includes("javafx") || tag.includes("java");
    case "JAVA_SPRING":
      return !tag.includes("javafx") && !tag.includes("python") && (!tag.includes("react") || lowerErr.includes("cors"));
    case "JS_NODE":
      return tag.includes("react") || tag.includes("node") || tag.includes("js") || lowerErr.includes("cors") || lowerErr.includes("eaddrinuse");
    case "POSTGRES":
      return tag.includes("postgres") || tag.includes("sql") || tag.includes("spring");
    case "PYTHON":
      return tag.includes("python") || tag.includes("postgres");
    case "OLLAMA":
      return tag.includes("ollama") || tag.includes("cornelius");
    default:
      return true;
  }
}

function createSeedKnowledgeBase(): ErrorKnowledgeItem[] {
  const now = new Date().toISOString();
  const rows: Array<Omit<ErrorKnowledgeItem, "id" | "createdAt">> = [
    {
      title: "NullPointerException ao invocar método em objeto nulo",
      errorType: "NullPointerException",
      errorCode: "JAVA_NPE",
      stackTag: "Java / Spring Boot",
      keywords: "nullpointerexception,cannot invoke,because,is null",
      rootCause:
        "Tentativa de acessar um método ou atributo de uma referência nula — muito comum quando uma dependência Spring não foi injetada corretamente ou um retorno de repositório/DTO veio nulo.",
      debugSteps:
        "1. Verifique a linha exata indicada no primeiro frame do seu pacote no stack trace. 2. Confirme se o campo está injetado via construtor e se a classe é gerenciada pelo Spring (@Service, @Component). 3. Adicione validação explícita ou Optional antes de desreferenciar o objeto.",
      verificationChecks:
        "Cheque se a classe foi instanciada manualmente com 'new' em vez de injeção de dependência e se o dado realmente existe no banco.",
    },
    {
      title: "Falha de injeção de dependência no Spring (NoSuchBeanDefinition / UnsatisfiedDependency)",
      errorType: "UnsatisfiedDependencyException",
      errorCode: "SPRING_DI",
      stackTag: "Java / Spring Boot",
      keywords: "unsatisfieddependencyexception,nosuchbeandefinitionexception,required a bean of type,could not be found",
      rootCause:
        "O container do Spring não encontrou um bean compatível para injetar na classe solicitada (falta de anotação de estereótipo, pacote fora do ComponentScan ou dependência faltando no pom.xml).",
      debugSteps:
        "1. Confira se a classe alvo possui @Service, @Repository, @Component ou @Bean. 2. Verifique se o pacote está abaixo da classe @SpringBootApplication. 3. Se houver múltiplas implementações, use @Qualifier ou @Primary.",
      verificationChecks: "Confirme no pom.xml se o starter correspondente está presente e execute 'mvn clean compile'.",
    },
    {
      title: "Erro de conexão com PostgreSQL (PSQLException / Connection refused)",
      errorType: "PSQLException",
      errorCode: "08001",
      stackTag: "PostgreSQL",
      keywords: "psqlexception,connection refused,connection to localhost,failed to obtain jdbc connection,hikari",
      rootCause:
        "A aplicação não conseguiu abrir conexão TCP com o servidor PostgreSQL na porta e host configurados em spring.datasource.url.",
      debugSteps:
        "1. Verifique se o serviço PostgreSQL ou container Docker está em execução. 2. Confirme host, porta (ex.: 5432 ou 5434), nome do banco, usuário e senha. 3. Teste conectividade de rede local na porta configurada.",
      verificationChecks: "Valide se não existe outro serviço ocupando a porta ou firewall bloqueando conexões locais.",
    },
    {
      title: "Violação de chave única no PostgreSQL (Duplicate key value)",
      errorType: "DataIntegrityViolationException",
      errorCode: "23505",
      stackTag: "PostgreSQL",
      keywords: "23505,duplicate key value violates unique constraint,dataintegrityviolationexception,unique constraint",
      rootCause:
        "Tentativa de inserir ou atualizar um registro com valor já existente em uma coluna com restrição UNIQUE.",
      debugSteps:
        "1. Identifique o nome da constraint na mensagem de erro. 2. Verifique no serviço se há checagem prévia antes do save. 3. Retorne HTTP 409 Conflict de forma controlada ao cliente.",
      verificationChecks: "Confira se a sequência SERIAL/IDENTITY não ficou dessincronizada após inserts manuais.",
    },
    {
      title: "Token JWT inválido, expirado ou JTI revogado (401 Unauthorized)",
      errorType: "ExpiredJwtException",
      errorCode: "401",
      stackTag: "Spring Security / JWT",
      keywords: "expiredjwtexception,signatureexception,malformedjwtexception,unauthorized,401,jti,bearer",
      rootCause:
        "O token JWT enviado no header Authorization está ausente, expirado, assinado com chave diferente ou teve seu JTI revogado após logout.",
      debugSteps:
        "1. Confirme se o header 'Authorization: Bearer <token>' está sendo enviado sem espaços extras. 2. Verifique se o usuário fez logout. 3. Faça novo login para gerar um novo JWT/JTI e confira se JWT_SECRET não mudou.",
      verificationChecks: "Inspecione o relógio do servidor e o tempo de expiração configurado.",
    },
    {
      title: "Bloqueio de CORS entre Frontend React e Backend Spring Boot",
      errorType: "CorsError",
      errorCode: "CORS",
      stackTag: "React / Spring Boot",
      keywords: "cors,access-control-allow-origin,blocked by cors policy,preflight",
      rootCause:
        "O navegador bloqueou a requisição cross-origin porque a origem do frontend não está liberada na configuração CORS do servidor.",
      debugSteps:
        "1. Adicione a origem exata (protocolo + host + porta) no CORS do Spring. 2. Garanta que o método OPTIONS esteja liberado. 3. Inclua Authorization e Content-Type em allowedHeaders.",
      verificationChecks: "Verifique no DevTools (aba Network) o cabeçalho Origin enviado e a resposta OPTIONS.",
    },
    {
      title: "React TypeError: Cannot read properties of undefined / null",
      errorType: "TypeError",
      errorCode: "JS_TYPE_ERROR",
      stackTag: "React / Node.js",
      keywords: "cannot read properties of undefined,cannot read properties of null,is undefined,typeerror",
      rootCause:
        "Um componente React tentou acessar uma propriedade ou executar .map() em um estado que ainda está undefined/null antes do retorno da API.",
      debugSteps:
        "1. Inicialize o estado com valor seguro (ex.: useState([])). 2. Use optional chaining (dados?.itens) antes de acessar propriedades aninhadas. 3. Valide o formato exato do JSON retornado pelo backend.",
      verificationChecks: "Inspecione o payload real da requisição na aba Network do navegador.",
    },
    {
      title: "Porta já em uso (EADDRINUSE / Web server failed to start)",
      errorType: "PortInUseException",
      errorCode: "EADDRINUSE",
      stackTag: "Node.js / Spring Boot",
      keywords: "eaddrinuse,address already in use,port 8080 was already in use,port 5173,failed to start",
      rootCause: "Outro processo já está escutando na mesma porta TCP que a aplicação tentou abrir.",
      debugSteps:
        "1. Identifique o processo ocupando a porta (Windows: 'netstat -ano | findstr :8080'). 2. Encerre o processo duplicado ou altere a porta. 3. Reinicie a aplicação.",
      verificationChecks: "Verifique se não há uma instância antiga do servidor rodando em outro terminal.",
    },
    {
      title: "Erro de sintaxe JSON / Unexpected token no fetch ou API",
      errorType: "SyntaxError",
      errorCode: "JSON_SYNTAX",
      stackTag: "React / Node.js",
      keywords: "unexpected token,is not valid json,syntaxerror,json.parse,unexpected end of json",
      rootCause:
        "O código tentou executar response.json() sobre uma resposta vazia (204) ou HTML/texto de erro retornado pelo servidor/proxy.",
      debugSteps:
        "1. Verifique response.ok e o cabeçalho Content-Type antes de chamar response.json(). 2. Inspecione o corpo bruto retornado na aba Network. 3. Confira se a URL base da API está correta.",
      verificationChecks: "Teste o endpoint diretamente com curl para confirmar o payload.",
    },
    {
      title: "JavaFX: Not on FX application thread",
      errorType: "IllegalStateException",
      errorCode: "JAVAFX_THREAD",
      stackTag: "JavaFX",
      keywords: "not on fx application thread,javafx,illegalstateexception,platform.runlater",
      rootCause:
        "Um componente da interface JavaFX foi atualizado diretamente a partir de uma thread secundária.",
      debugSteps:
        "1. Envolva atualizações de UI em Platform.runLater(() -> { ... }). 2. Use Task ou CompletableFuture para chamadas HTTP e atualize a UI dentro de Platform.runLater.",
      verificationChecks: "Revise listeners e callbacks assíncronos que alteram ObservableList ligada à UI.",
    },
    {
      title: "JavaFX: Runtime components are missing",
      errorType: "RuntimeException",
      errorCode: "JAVAFX_RUNTIME",
      stackTag: "JavaFX",
      keywords: "javafx runtime components are missing,required to run this application,openjfx",
      rootCause:
        "A classe principal estende javafx.application.Application e foi iniciada sem o module-path do JavaFX ou sem uma classe Launcher intermediária.",
      debugSteps:
        "1. Execute usando 'mvn javafx:run'. 2. Ou crie uma classe Launcher separada com método main chamando Application.launch(SuaApp.class, args).",
      verificationChecks: "Verifique se a versão do OpenJFX no pom.xml é compatível com o JDK instalado.",
    },
    {
      title: "Ollama indisponível ou modelo não encontrado (404 / Connection refused)",
      errorType: "ConnectException",
      errorCode: "OLLAMA_OFFLINE",
      stackTag: "Ollama / Cornelius",
      keywords: "11434,ollama,model not found,connection refused,connectexception",
      rootCause:
        "O daemon local do Ollama não está rodando na porta 11434 ou o modelo configurado ainda não foi baixado localmente.",
      debugSteps:
        "1. Verifique se o Ollama está em execução em http://localhost:11434/api/tags. 2. Liste modelos com 'ollama list'. 3. Execute 'ollama pull <modelo>' se necessário.",
      verificationChecks: "Confirme se a URL do Ollama não aponta para um host/porta diferente.",
    },
    {
      title: "Módulo não encontrado no Node.js / Vite (Cannot find module)",
      errorType: "Error",
      errorCode: "MODULE_NOT_FOUND",
      stackTag: "React / Node.js",
      keywords: "cannot find module,module not found,failed to resolve import,enoent",
      rootCause: "Dependência não instalada no node_modules ou caminho de importação relativo/case-sensitive incorreto.",
      debugSteps:
        "1. Execute 'npm install' na pasta do projeto frontend. 2. Confira o nome exato do pacote no package.json e a grafia do arquivo importado. 3. Reinicie o Vite.",
      verificationChecks: "Apague node_modules e rode 'npm ci' caso haja instalação corrompida.",
    },
    {
      title: "Erro de serialização / LazyInitializationException no Hibernate",
      errorType: "LazyInitializationException",
      errorCode: "HIBERNATE_LAZY",
      stackTag: "Java / Spring Boot",
      keywords: "lazyinitializationexception,could not initialize proxy,no session,hibernate",
      rootCause:
        "Uma associação LAZY de uma entidade JPA foi acessada fora de uma transação ativa durante serialização Jackson.",
      debugSteps:
        "1. Retorne DTOs montados dentro de @Transactional(readOnly = true). 2. Use JOIN FETCH na consulta JPQL quando precisar carregar o relacionamento.",
      verificationChecks: "Confirme se spring.jpa.open-in-view está false e mapeie apenas campos necessários.",
    },
  ];

  return rows.map((row, idx) => ({
    ...row,
    id: idx + 1,
    createdAt: now,
  }));
}

let memoryState: ErrorCauseStoreState | null = null;

async function loadState(): Promise<ErrorCauseStoreState> {
  try {
    const store = getStore("hb-errorcause-state");
    const saved = (await store.get("state", { type: "json" })) as ErrorCauseStoreState | null;
    if (saved && Array.isArray(saved.knowledgeBase)) {
      memoryState = saved;
      return saved;
    }
  } catch {
    // Fallback to memory
  }
  if (!memoryState) {
    const seeded = createSeedKnowledgeBase();
    memoryState = {
      nextKbId: seeded.length + 1,
      nextAnalysisId: 1,
      knowledgeBase: seeded,
      history: [],
    };
  }
  return memoryState;
}

async function persistState(state: ErrorCauseStoreState): Promise<void> {
  memoryState = state;
  try {
    const store = getStore("hb-errorcause-state");
    await store.setJSON("state", state);
  } catch {
    // Keep memory state
  }
}

export function parseErrorLog(rawError: string) {
  const normalized = (rawError || "").replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return {
      type: "Não identificado",
      message: "Nenhum log informado",
      file: "—",
      line: "—",
      code: "—",
      possibleReasons: DEFAULT_REASONS,
    };
  }

  const lines = normalized.split("\n");
  let type = "Erro não classificado";
  let message = lines[0].trim();
  let file = "—";
  let line = "—";
  let code = "—";

  const javaEx = /(?:Caused by:\s*)?([a-zA-Z0-9_.$]*(?:Exception|Error|Throwable))(?::\s*(.*))?/;
  const jsEx = /\b((?:Type|Reference|Syntax|Range|URI|Eval|Aggregate|Internal|Axios|Fetch)?Error):\s*(.+)/;
  const pyEx = /\b([A-Z][a-zA-Z0-9_]*(?:Error|Exception|Warning)):\s*(.+)/;

  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i].trim();
    if (l.startsWith("Caused by:")) {
      const m = l.match(javaEx);
      if (m) {
        type = m[1].split(".").pop() || m[1];
        message = m[2]?.trim() || l;
        break;
      }
    }
  }

  if (type === "Erro não classificado") {
    for (const l of lines) {
      const t = l.trim();
      const jsM = t.match(jsEx);
      if (jsM) {
        type = jsM[1];
        message = jsM[2].trim();
        break;
      }
      const javaM = t.match(javaEx);
      if (javaM) {
        type = javaM[1].split(".").pop() || javaM[1];
        message = javaM[2]?.trim() || t;
        break;
      }
      const pyM = t.match(pyEx);
      if (pyM) {
        type = pyM[1];
        message = pyM[2].trim();
        break;
      }
    }
  }

  const javaLoc = normalized.match(/\(([A-Za-z0-9_$-]+\.(?:java|kt|groovy)):(\d+)\)/);
  const jsLoc = normalized.match(/(?:at\s+.*?\(?|in\s+)([\w./\\-]+\.(?:js|jsx|ts|tsx|mjs|cjs|vue)):(\d+)/);
  const pyLoc = normalized.match(/File\s+"([^"]+)",\s+line\s+(\d+)/);

  if (javaLoc) {
    file = javaLoc[1];
    line = javaLoc[2];
  } else if (jsLoc) {
    file = jsLoc[1];
    line = jsLoc[2];
  } else if (pyLoc) {
    file = pyLoc[1];
    line = pyLoc[2];
  }

  const codeM = normalized.match(
    /(?:SQLState[:\s]*([0-9A-Z]{5})|\b(ERR_[A-Z0-9_]+|ECONNREFUSED|ENOTFOUND|EADDRINUSE|EACCES|ENOENT|ETIMEDOUT|CORS|40[0-9]|50[0-9])\b|\bcode[:=\s]+([A-Z0-9_-]{3,20}))/i
  );
  if (codeM) {
    code = (codeM[1] || codeM[2] || codeM[3] || "—").toUpperCase();
  }

  if (message.length > 220) {
    message = `${message.slice(0, 217)}...`;
  }

  const lower = normalized.toLowerCase();
  const reasons = new Set<string>();
  if (/(syntax|unexpected token|parseerror|expected)/.test(lower)) reasons.add("Erro de sintaxe");
  if (/(module not found|classnotfound|noclassdeffound|cannot find module|unsatisfieddependency|nosuchbeandefinition)/.test(lower))
    reasons.add("Dependência ausente");
  if (/(nullpointer|undefined|is not defined|cannot read properties of null|cannot read properties of undefined)/.test(lower))
    reasons.add("Variável indefinida ou nula");
  if (/(401|403|unauthorized|forbidden|eacces|permission denied|jwt|jti|accessdenied)/.test(lower))
    reasons.add("Permissão negada / Autenticação");
  if (/(econnrefused|cors|fetch|axios|timeout|500|502|503|404|connection refused)/.test(lower))
    reasons.add("Falha na requisição / Conexão");
  if (/(psql|postgres|sql|constraint|relation|duplicate key)/.test(lower))
    reasons.add("Erro de banco de dados / SQL");
  if (/(eaddrinuse|address already in use|port)/.test(lower)) reasons.add("Conflito de porta / Ambiente");

  return {
    type,
    message,
    file,
    line,
    code,
    possibleReasons: reasons.size > 0 ? Array.from(reasons) : DEFAULT_REASONS,
  };
}

export async function analyzeWithErrorCause(rawError: string, environmentStack: string): Promise<ErrorAnalysisItem> {
  const start = Date.now();
  const state = await loadState();
  const parsed = parseErrorLog(rawError);
  const lowerErr = rawError.toLowerCase();
  const lowerStack = (environmentStack || "").toLowerCase();
  const errTokens = new Set((lowerErr + " " + lowerStack).split(/[^a-z0-9_]+/).filter((t) => t.length >= 3));

  const detectedEco = detectEcosystem(lowerErr, lowerStack);
  const rawScored = state.knowledgeBase
    .filter((entry) => isCompatibleEcosystem(detectedEco, entry.stackTag, lowerErr))
    .map((entry) => {
      let score = 0;
      if (entry.errorType && lowerErr.includes(entry.errorType.toLowerCase())) score += 12;
      if (entry.errorCode && entry.errorCode !== "—" && lowerErr.includes(entry.errorCode.toLowerCase())) score += 10;
      if (entry.stackTag && (lowerStack.includes(entry.stackTag.toLowerCase()) || lowerErr.includes(entry.stackTag.toLowerCase()))) score += 4;
      for (const kw of (entry.keywords || "").split(",")) {
        const k = kw.trim().toLowerCase();
        if (k.length >= 3 && lowerErr.includes(k)) score += 5;
      }
      for (const tok of entry.title.toLowerCase().split(/[^a-z0-9_]+/)) {
        if (tok.length >= 4 && errTokens.has(tok)) score += 2;
      }
      return { entry, score };
    })
    .filter((m) => m.score >= 10)
    .sort((a, b) => b.score - a.score);

  const topScore = rawScored.length > 0 ? rawScored[0].score : 0;
  const minSecondary = Math.max(10, Math.ceil(topScore * 0.72));
  const scored = rawScored.filter((m) => m.score >= minSecondary).slice(0, 3);

  const loc = parsed.file !== "—" ? ` no arquivo \`${parsed.file}\`${parsed.line !== "—" ? ` (linha \`${parsed.line}\`)` : ""}` : "";
  const codeInfo = parsed.code !== "—" ? ` com código \`${parsed.code}\`` : "";

  const kbContext =
    scored.length > 0
      ? scored
          .map(
            (m, i) =>
              `[${i + 1}] ${m.entry.title} (Stack: ${m.entry.stackTag} | Tipo: ${m.entry.errorType} | Score: ${m.score})\nCausa conhecida: ${m.entry.rootCause}\nPassos: ${m.entry.debugSteps}\nVerificações: ${m.entry.verificationChecks}`
          )
          .join("\n\n")
      : "Nenhum registro com correspondência suficiente encontrado na base local.";

  const aiPrompt = CORNELIUS_ERRORCAUSE_PROMPT_TEMPLATE.replace(
    "{{AMBIENTE_OU_STACK}}",
    environmentStack?.trim() || "Não informado"
  )
    .replace("{{BASE_DE_ERROS_RECUPERADA}}", kbContext)
    .replace("{{MENSAGEM_DE_ERRO}}", rawError.slice(0, 5000));

  const aiResult = await generateErrorCauseAiDiagnosis(aiPrompt);

  let responseText: string;
  let liveLlm = false;
  let engineUsed = "Cornelius.AI ErrorCause (Base Local)";

  if (aiResult) {
    responseText = aiResult.text;
    liveLlm = true;
    engineUsed = "Cornelius.AI";
  } else if (scored.length > 0) {
    const top = scored[0].entry;
    const steps = top.debugSteps
      .split(/(?=\b\d+\.\s)/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => `  ${s}`)
      .join("\n");
    responseText = [
      `- **Resumo do erro:** Foi detectado o erro \`${parsed.type}\`${codeInfo}${loc} — ${parsed.message}`,
      `- **Causa provável:** *(Base de Erros Local — ${top.title})* — ${top.rootCause}`,
      `- **Como debugar e resolver:**\n${steps}`,
      `- **O que verificar se persistir:** ${top.verificationChecks}`,
    ].join("\n\n");
  } else {
    responseText = [
      `- **Resumo do erro:** \`${parsed.type}\`${codeInfo}${loc} — \`${parsed.message}\`.`,
      `- **Causa provável:** *(Análise geral — sem correspondência na Base de Erros Local)* — Indícios: ${parsed.possibleReasons.join(", ")}.`,
      `- **Como debugar e resolver:**\n  1. Inspecione o ponto de origem${loc || " no stack trace completo"}.\n  2. Valide os pontos relacionados aos motivos inferidos (${parsed.possibleReasons.join("; ")}).\n  3. Cadastre o padrão na aba **Base de Erros** após confirmar a causa raiz.`,
      `- **O que verificar se persistir:** Valide versões de dependências, variáveis de ambiente e logs completos do servidor.`,
    ].join("\n\n");
  }

  const analysis: ErrorAnalysisItem = {
    id: state.nextAnalysisId++,
    rawError: rawError.slice(0, 8000),
    environmentStack: (environmentStack || "").slice(0, 180),
    details: {
      type: parsed.type,
      message: parsed.message,
      file: parsed.file,
      line: parsed.line,
      code: parsed.code,
    },
    possibleReasons: parsed.possibleReasons,
    matchedFromKb: scored.length > 0,
    matchedKbSummary: scored.map((m) => `${m.entry.title} (${m.entry.stackTag})`).join(" | "),
    matchedEntries: scored.map((m) => ({
      id: m.entry.id,
      title: m.entry.title,
      errorType: m.entry.errorType,
      stackTag: m.entry.stackTag,
      score: m.score,
    })),
    corneliusResponse: responseText,
    engineUsed,
    nodeExecuted: liveLlm ? "Cornelius Cloud" : "Base Local",
    liveLlm,
    timeMs: Math.max(22, Date.now() - start),
    createdAt: new Date().toISOString(),
  };

  state.history = [analysis, ...state.history].slice(0, 30);
  await persistState(state);
  return analysis;
}

export async function getErrorCauseHistory(): Promise<ErrorAnalysisItem[]> {
  const state = await loadState();
  return state.history;
}

export async function deleteErrorCauseHistory(id: number): Promise<boolean> {
  const state = await loadState();
  const before = state.history.length;
  state.history = state.history.filter((h) => h.id !== id);
  await persistState(state);
  return state.history.length < before;
}

export async function listErrorCauseKb(): Promise<ErrorKnowledgeItem[]> {
  const state = await loadState();
  return state.knowledgeBase;
}

export async function addErrorCauseKb(input: Record<string, string>): Promise<ErrorKnowledgeItem> {
  const state = await loadState();
  const item: ErrorKnowledgeItem = {
    id: state.nextKbId++,
    title: (input.title || "").trim().slice(0, 190),
    errorType: (input.errorType || "").trim().slice(0, 110),
    errorCode: (input.errorCode || "CUSTOM").trim().slice(0, 55),
    stackTag: (input.stackTag || "Geral").trim().slice(0, 110),
    keywords: (input.keywords || input.errorType || "").trim().slice(0, 500),
    rootCause: (input.rootCause || "").trim().slice(0, 1500),
    debugSteps: (input.debugSteps || "").trim().slice(0, 2000),
    verificationChecks: (input.verificationChecks || "Validar logs após a correção.").trim().slice(0, 1000),
    createdAt: new Date().toISOString(),
  };
  if (!item.title || !item.errorType || !item.rootCause || !item.debugSteps) {
    throw new Error("Título, tipo do erro, causa conhecida e passos de correção são obrigatórios.");
  }
  state.knowledgeBase = [item, ...state.knowledgeBase];
  await persistState(state);
  return item;
}

export async function deleteErrorCauseKb(id: number): Promise<boolean> {
  const state = await loadState();
  const before = state.knowledgeBase.length;
  state.knowledgeBase = state.knowledgeBase.filter((k) => k.id !== id);
  await persistState(state);
  return state.knowledgeBase.length < before;
}
