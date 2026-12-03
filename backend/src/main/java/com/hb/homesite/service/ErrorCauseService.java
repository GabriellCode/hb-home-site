package com.hb.homesite.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.PreparedStatement;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

/**
 * Motor completo do projeto ErrorCause integrado ao Cornelius.AI.
 * Executa parsing estruturado de stack traces/logs, cruzamento ponderado contra a
 * Base de Erros Local (PostgreSQL), construcao do prompt tecnico do Cornelius e
 * inferencia resiliente (No Cornelius i7/Local -> Ollama Local -> Motor RAG Deterministico).
 */
@Service
public class ErrorCauseService {

    private static final String EXACT_PROMPT_TEMPLATE = """
            Você é um assistente técnico especialista em depuração e diagnóstico de software.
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
            {{MENSAGEM_DE_ERRO}}""";

    public record KnowledgeEntry(
            long id,
            String title,
            String errorType,
            String errorCode,
            String stackTag,
            String keywords,
            String rootCause,
            String debugSteps,
            String verificationChecks,
            String createdAt
    ) {}

    public record MatchedEntry(KnowledgeEntry entry, int score) {}

    private record EngineAnswer(String text, String engineUsed, String nodeExecuted, boolean liveLlm) {}

    private final JdbcTemplate jdbcTemplate;
    private final ErrorCauseParserService parserService;
    private final JavaSerializationVault serializationVault;
    private final DataTreatmentService dataTreatment;
    private final TelemetryAndWarningService telemetryService;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient;

    public ErrorCauseService(
            JdbcTemplate jdbcTemplate,
            ErrorCauseParserService parserService,
            JavaSerializationVault serializationVault,
            DataTreatmentService dataTreatment,
            TelemetryAndWarningService telemetryService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.parserService = parserService;
        this.serializationVault = serializationVault;
        this.dataTreatment = dataTreatment;
        this.telemetryService = telemetryService;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofMillis(2000))
                .executor(Executors.newVirtualThreadPerTaskExecutor())
                .build();
    }

    public Map<String, Object> analyzeError(String rawErrorInput, String environmentStack, String nodePreference) {
        long startMs = System.currentTimeMillis();

        String rawError = cleanLogInput(rawErrorInput, 8000);
        String stack = cleanLogInput(environmentStack, 180);

        // 1. Parse estruturado (Tipo, Mensagem, Arquivo, Linha, Código, Possíveis motivos)
        ErrorCauseParserService.ParsedErrorDetails parsed = parserService.parse(rawError);

        // 2. Cruzamento ponderado com a Base de Erros Local (PostgreSQL)
        List<MatchedEntry> matches = findSimilarErrors(rawError, stack, 3);
        String formattedKb = formatForPrompt(matches);
        String kbSummary = summarizeMatches(matches);

        // 3. Construção do Prompt Técnico Exato do ErrorCause para o Cornelius
        String prompt = buildPrompt(stack, formattedKb, rawError);

        // 4. Invocação do Cornelius (Nó i7/Local -> Ollama Local -> Motor RAG Determinístico)
        EngineAnswer answer = askCorneliusEngine(prompt, parsed, matches, stack, nodePreference);
        long elapsedMs = Math.max(24L, System.currentTimeMillis() - startMs);

        // 5. Persistência segura no PostgreSQL (error_analyses)
        long savedId = saveAnalysis(
                rawError,
                stack,
                parsed,
                !matches.isEmpty(),
                kbSummary,
                answer.text(),
                answer.engineUsed(),
                answer.nodeExecuted(),
                elapsedMs
        );

        return buildAnalysisPayload(
                savedId,
                rawError,
                stack,
                parsed,
                !matches.isEmpty(),
                matches,
                kbSummary,
                answer.text(),
                answer.engineUsed(),
                answer.nodeExecuted(),
                answer.liveLlm(),
                elapsedMs,
                Instant.now().toString()
        );
    }

    public List<Map<String, Object>> getHistory(int limit) {
        return jdbcTemplate.query(
                "SELECT id, raw_error, environment_stack, parsed_type, parsed_message, parsed_file, parsed_line, parsed_code, possible_reasons, matched_from_kb, matched_kb_summary, cornelius_response, engine_used, node_executed, time_ms, created_at FROM error_analyses ORDER BY id DESC LIMIT ?",
                (rs, rowNum) -> {
                    String reasonsStr = rs.getString("possible_reasons");
                    List<String> reasons = (reasonsStr == null || reasonsStr.isBlank())
                            ? parserService.defaultReasons()
                            : Arrays.stream(reasonsStr.split("\\|\\|")).filter(s -> !s.isBlank()).toList();
                    Timestamp ts = rs.getTimestamp("created_at");
                    ErrorCauseParserService.ParsedErrorDetails details = new ErrorCauseParserService.ParsedErrorDetails(
                            rs.getString("parsed_type"),
                            rs.getString("parsed_message"),
                            rs.getString("parsed_file"),
                            rs.getString("parsed_line"),
                            rs.getString("parsed_code"),
                            reasons
                    );
                    return buildAnalysisPayload(
                            rs.getLong("id"),
                            rs.getString("raw_error"),
                            rs.getString("environment_stack"),
                            details,
                            rs.getBoolean("matched_from_kb"),
                            List.of(),
                            rs.getString("matched_kb_summary"),
                            rs.getString("cornelius_response"),
                            rs.getString("engine_used"),
                            rs.getString("node_executed"),
                            true,
                            rs.getLong("time_ms"),
                            ts != null ? ts.toInstant().toString() : Instant.now().toString()
                    );
                },
                Math.max(1, Math.min(limit, 50))
        );
    }

    public boolean deleteHistory(long id) {
        return jdbcTemplate.update("DELETE FROM error_analyses WHERE id = ?", id) > 0;
    }

    public List<KnowledgeEntry> listKnowledgeBase() {
        return jdbcTemplate.query(
                "SELECT id, title, error_type, error_code, stack_tag, keywords, root_cause, debug_steps, verification_checks, created_at FROM error_knowledge_base ORDER BY id DESC",
                (rs, rowNum) -> {
                    Timestamp ts = rs.getTimestamp("created_at");
                    return new KnowledgeEntry(
                            rs.getLong("id"),
                            rs.getString("title"),
                            rs.getString("error_type"),
                            rs.getString("error_code"),
                            rs.getString("stack_tag"),
                            rs.getString("keywords"),
                            rs.getString("root_cause"),
                            rs.getString("debug_steps"),
                            rs.getString("verification_checks"),
                            ts != null ? ts.toInstant().toString() : Instant.now().toString()
                    );
                }
        );
    }

    public KnowledgeEntry createKnowledgeEntry(Map<String, String> input) {
        String title = cleanLogInput(input.get("title"), 190);
        String errorType = cleanLogInput(input.get("errorType"), 110);
        String errorCode = cleanLogInput(input.getOrDefault("errorCode", "CUSTOM"), 55);
        String stackTag = cleanLogInput(input.getOrDefault("stackTag", "Geral"), 110);
        String keywords = cleanLogInput(input.get("keywords"), 500);
        String rootCause = cleanLogInput(input.get("rootCause"), 1500);
        String debugSteps = cleanLogInput(input.get("debugSteps"), 2000);
        String verificationChecks = cleanLogInput(input.getOrDefault("verificationChecks", "Validar logs após a correção."), 1000);

        if (title.isBlank() || errorType.isBlank() || rootCause.isBlank() || debugSteps.isBlank()) {
            throw new IllegalArgumentException("Título, tipo do erro, causa conhecida e passos de correção são obrigatórios.");
        }

        String sql = """
            INSERT INTO error_knowledge_base (title, error_type, error_code, stack_tag, keywords, root_cause, debug_steps, verification_checks)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """;
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, new String[]{"id"});
            ps.setString(1, title);
            ps.setString(2, errorType);
            ps.setString(3, errorCode);
            ps.setString(4, stackTag);
            ps.setString(5, keywords.isBlank() ? errorType.toLowerCase(Locale.ROOT) : keywords);
            ps.setString(6, rootCause);
            ps.setString(7, debugSteps);
            ps.setString(8, verificationChecks);
            return ps;
        }, keyHolder);

        long id = keyHolder.getKey() != null ? keyHolder.getKey().longValue() : 0L;
        return new KnowledgeEntry(id, title, errorType, errorCode, stackTag, keywords, rootCause, debugSteps, verificationChecks, Instant.now().toString());
    }

    public boolean deleteKnowledgeEntry(long id) {
        return jdbcTemplate.update("DELETE FROM error_knowledge_base WHERE id = ?", id) > 0;
    }

    public List<MatchedEntry> findSimilarErrors(String rawError, String stackContext, int limit) {
        if (rawError == null || rawError.isBlank()) {
            return List.of();
        }

        String lowerError = rawError.toLowerCase(Locale.ROOT);
        String lowerStack = stackContext == null ? "" : stackContext.toLowerCase(Locale.ROOT);
        Set<String> errorTokens = tokenize(lowerError + " " + lowerStack);
        String detectedEcosystem = detectEcosystem(lowerError, lowerStack);

        List<KnowledgeEntry> all = listKnowledgeBase();
        List<MatchedEntry> scored = new ArrayList<>();

        for (KnowledgeEntry entry : all) {
            if (!isCompatibleEcosystem(detectedEcosystem, safeLower(entry.stackTag()), lowerError)) {
                continue;
            }

            int score = 0;

            String type = safeLower(entry.errorType());
            if (!type.isBlank() && lowerError.contains(type)) {
                score += 12;
            }

            String code = safeLower(entry.errorCode());
            if (!code.isBlank() && !code.equals("—") && lowerError.contains(code)) {
                score += 10;
            }

            String stackTag = safeLower(entry.stackTag());
            if (!stackTag.isBlank() && (lowerStack.contains(stackTag) || lowerError.contains(stackTag))) {
                score += 4;
            }

            if (entry.keywords() != null) {
                for (String kw : entry.keywords().split(",")) {
                    String k = kw.trim().toLowerCase(Locale.ROOT);
                    if (k.length() >= 3 && lowerError.contains(k)) {
                        score += 5;
                    }
                }
            }

            Set<String> titleTokens = tokenize(safeLower(entry.title()));
            for (String tok : titleTokens) {
                if (tok.length() >= 4 && errorTokens.contains(tok)) {
                    score += 2;
                }
            }

            if (score >= 10) {
                scored.add(new MatchedEntry(entry, score));
            }
        }

        List<MatchedEntry> sorted = scored.stream()
                .sorted(Comparator.comparingInt(MatchedEntry::score).reversed())
                .toList();

        if (sorted.isEmpty()) {
            return List.of();
        }

        int topScore = sorted.get(0).score();
        int minSecondaryScore = Math.max(10, (int) Math.ceil(topScore * 0.72));

        return sorted.stream()
                .filter(m -> m.score() >= minSecondaryScore)
                .limit(limit)
                .toList();
    }

    private String detectEcosystem(String lowerError, String lowerStack) {
        if (lowerError.contains("javafx") || lowerError.contains("openjfx") || lowerError.contains("fx application thread")) {
            return "JAVAFX";
        }
        if (lowerError.contains("psqlexception") || lowerError.contains("postgresql") || lowerError.contains("sqlstate")) {
            return "POSTGRES";
        }
        if (lowerError.contains("traceback (most recent call last)") || lowerError.contains(".py\", line")) {
            return "PYTHON";
        }
        if (lowerError.contains(".jsx:") || lowerError.contains(".tsx:") || lowerError.contains(".js:") || lowerError.contains("node_modules")
                || lowerError.contains("cannot read properties of") || lowerError.contains("cannot find module")) {
            return "JS_NODE";
        }
        if (lowerError.contains(".java:") || lowerError.contains("java.lang.") || lowerError.contains("org.springframework")) {
            return "JAVA_SPRING";
        }
        if (lowerError.contains("ollama") || lowerError.contains("11434")) {
            return "OLLAMA";
        }
        if (lowerStack.contains("python") && !lowerStack.contains("java")) return "PYTHON";
        return "ANY";
    }

    private boolean isCompatibleEcosystem(String detectedEcosystem, String entryStackTag, String lowerError) {
        if ("ANY".equals(detectedEcosystem) || entryStackTag.isBlank() || entryStackTag.contains("geral")) {
            return true;
        }
        return switch (detectedEcosystem) {
            case "JAVAFX" -> entryStackTag.contains("javafx") || entryStackTag.contains("java");
            case "JAVA_SPRING" -> !entryStackTag.contains("javafx") && !entryStackTag.contains("python")
                    && (!entryStackTag.contains("react") || lowerError.contains("cors"));
            case "JS_NODE" -> entryStackTag.contains("react") || entryStackTag.contains("node")
                    || entryStackTag.contains("js") || lowerError.contains("cors") || lowerError.contains("eaddrinuse");
            case "POSTGRES" -> entryStackTag.contains("postgres") || entryStackTag.contains("sql") || entryStackTag.contains("spring");
            case "PYTHON" -> entryStackTag.contains("python") || entryStackTag.contains("postgres");
            case "OLLAMA" -> entryStackTag.contains("ollama") || entryStackTag.contains("cornelius");
            default -> true;
        };
    }

    private EngineAnswer askCorneliusEngine(
            String prompt,
            ErrorCauseParserService.ParsedErrorDetails parsed,
            List<MatchedEntry> matches,
            String stack,
            String nodePreference
    ) {
        Map<String, String> cfg = serializationVault.getPacketAttributes("cornelius_cluster_config");
        String localUrl = cfg.getOrDefault("localNodeUrl", "http://127.0.0.1:8080");
        String notebookUrl = cfg.getOrDefault("notebookNodeUrl", "http://192.168.1.7:8080");
        String ollamaUrl = cfg.getOrDefault("ollamaBaseUrl", "http://127.0.0.1:11434");
        String ollamaModel = cfg.getOrDefault("ollamaModel", "llama3.2:latest");

        // 1. Tenta o nó Cornelius.AI (Notebook i7-2th ou Localhost) primeiro
        List<String> corneliusOrder = "LOCAL".equalsIgnoreCase(nodePreference)
                ? List.of(localUrl, notebookUrl)
                : List.of(notebookUrl, localUrl);

        for (String endpoint : corneliusOrder) {
            try {
                String jsonBody = objectMapper.writeValueAsString(Map.of("message", prompt));
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(endpoint.replaceAll("/+$", "") + "/api/chat"))
                        .header("Content-Type", "application/json; charset=UTF-8")
                        .timeout(Duration.ofMillis(7000))
                        .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                        .build();
                HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200) {
                    Map<String, Object> body = objectMapper.readValue(resp.body(), new TypeReference<>() {});
                    Object textObj = body.get("response");
                    if (textObj != null && !String.valueOf(textObj).isBlank()) {
                        String nodeLabel = endpoint.equals(notebookUrl)
                                ? "Notebook Dedicado (i7 2th • 8GB RAM • SSD)"
                                : "Host Local (Java 21)";
                        return new EngineAnswer(
                                String.valueOf(textObj).trim(),
                                "Cornelius.AI + ErrorCause (" + body.getOrDefault("provider", "Hybrid Engine") + ")",
                                nodeLabel,
                                true
                        );
                    }
                }
            } catch (Exception ignored) {}
        }

        // 2. Tenta Ollama local diretamente (mesmo motor do projeto ErrorCause)
        try {
            Map<String, Object> ollamaPayload = new LinkedHashMap<>();
            ollamaPayload.put("model", ollamaModel);
            ollamaPayload.put("prompt", prompt);
            ollamaPayload.put("stream", false);
            ollamaPayload.put("options", Map.of(
                    "temperature", 0.2,
                    "top_p", 0.9,
                    "num_predict", 550,
                    "num_ctx", 2048
            ));

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(ollamaUrl.replaceAll("/+$", "") + "/api/generate"))
                    .header("Content-Type", "application/json; charset=UTF-8")
                    .timeout(Duration.ofSeconds(25))
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(ollamaPayload)))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = objectMapper.readTree(resp.body());
                String text = root.path("response").asText("").trim();
                if (!text.isBlank()) {
                    return new EngineAnswer(
                            text,
                            "Cornelius AI (via Ollama Local — " + ollamaModel + ")",
                            "Ollama Daemon Local",
                            true
                    );
                }
            }
        } catch (Exception ignored) {}

        // 3. Motor RAG Determinístico do Cornelius ErrorCause (sempre responde com precisão mesmo offline)
        telemetryService.recordSilentWarning(
                "WARN-ERRORCAUSE-RAG-EDGE",
                "ERRORCAUSE_DETERMINISTIC_FALLBACK",
                "ErrorCause executou diagnóstico via Motor RAG Local do Cornelius (" + parsed.type() + ")",
                "Nó Cornelius (" + notebookUrl + ") e Ollama (" + ollamaUrl + ") estavam em repouso; resposta estruturada gerada via Base de Erros PostgreSQL.",
                "Parece não ser um bug pois o usuário recebeu o diagnóstico técnico completo com HTTP 200 OK, mas notifica o Admin que o LLM externo está em standby.",
                61
        );

        String deterministicResponse = buildDeterministicDiagnosis(parsed, matches, stack);
        return new EngineAnswer(
                deterministicResponse,
                "Cornelius.AI ErrorCause Engine (Base RAG PostgreSQL)",
                "Spring Boot Edge (Notebook i7-2th / Ollama em Standby)",
                false
        );
    }

    private String buildDeterministicDiagnosis(
            ErrorCauseParserService.ParsedErrorDetails parsed,
            List<MatchedEntry> matches,
            String stack
    ) {
        StringBuilder sb = new StringBuilder();
        String locationInfo = !"—".equals(parsed.file())
                ? " no arquivo `" + parsed.file() + "`" + (!"—".equals(parsed.line()) ? " (linha `" + parsed.line() + "`)" : "")
                : "";
        String codeInfo = !"—".equals(parsed.code()) ? " com código `" + parsed.code() + "`" : "";

        if (!matches.isEmpty()) {
            KnowledgeEntry top = matches.get(0).entry();
            sb.append("- **Resumo do erro:** Foi detectado o erro `").append(parsed.type()).append("`")
                    .append(codeInfo).append(locationInfo)
                    .append(" — ").append(parsed.message()).append("\n\n");

            sb.append("- **Causa provável:** *(Correspondência direta na Base de Erros Local — ")
                    .append(top.title()).append(" | Stack: ").append(top.stackTag()).append(")* — ")
                    .append(top.rootCause()).append("\n\n");

            sb.append("- **Como debugar e resolver:**\n");
            for (String step : splitSteps(top.debugSteps())) {
                sb.append("  ").append(step).append("\n");
            }
            sb.append("\n");

            sb.append("- **O que verificar se persistir:** ").append(top.verificationChecks());
            return sb.toString();
        }

        // Sem correspondência clara na base — segue regra estrita #2 (dizer explicitamente sem inventar)
        sb.append("- **Resumo do erro:** O log informa `").append(parsed.type()).append("`")
                .append(codeInfo).append(locationInfo)
                .append(" com a mensagem: `").append(parsed.message()).append("`.\n\n");

        sb.append("- **Causa provável:** *(Análise geral — nenhum registro com correspondência suficiente foi encontrado na Base de Erros Local)* — ")
                .append("Os indícios extraídos do log apontam prioritariamente para: ")
                .append(String.join(", ", parsed.possibleReasons()))
                .append(stack != null && !stack.isBlank() ? " no ambiente `" + stack + "`." : ".")
                .append("\n\n");

        sb.append("- **Como debugar e resolver:**\n");
        if (!"—".equals(parsed.file())) {
            sb.append("  1. Abra `").append(parsed.file()).append("`")
                    .append(!"—".equals(parsed.line()) ? " exatamente na linha `" + parsed.line() + "`" : "")
                    .append(" e inspecione os valores e referências utilizados nesse ponto.\n");
        } else {
            sb.append("  1. Reproduza o cenário capturando o stack trace completo com arquivo e linha de origem.\n");
        }
        sb.append("  2. Valide os pontos ligados aos motivos inferidos (").append(String.join("; ", parsed.possibleReasons())).append(").\n");
        sb.append("  3. Após confirmar a causa raiz no seu ambiente, cadastre este padrão na aba **Base de Erros Local** para que o Cornelius o reconheça instantaneamente em análises futuras.\n\n");

        sb.append("- **O que verificar se persistir:** Confirme versões das dependências, variáveis de ambiente, logs completos do servidor/navegador e conectividade do nó Cornelius/Ollama para análise generativa estendida.");
        return sb.toString();
    }

    private List<String> splitSteps(String stepsText) {
        if (stepsText == null || stepsText.isBlank()) return List.of("1. Inspecione o stack trace completo.");
        String[] parts = stepsText.split("(?=\\b\\d+\\.\\s)");
        List<String> list = new ArrayList<>();
        for (String p : parts) {
            String trimmed = p.trim();
            if (!trimmed.isBlank()) list.add(trimmed);
        }
        return list.isEmpty() ? List.of("1. " + stepsText.trim()) : list;
    }

    private long saveAnalysis(
            String rawError,
            String stack,
            ErrorCauseParserService.ParsedErrorDetails parsed,
            boolean matchedFromKb,
            String kbSummary,
            String corneliusResponse,
            String engineUsed,
            String nodeExecuted,
            long timeMs
    ) {
        String sql = """
            INSERT INTO error_analyses (
                raw_error, environment_stack, parsed_type, parsed_message, parsed_file, parsed_line, parsed_code,
                possible_reasons, matched_from_kb, matched_kb_summary, cornelius_response, engine_used, node_executed, time_ms
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """;
        KeyHolder keyHolder = new GeneratedKeyHolder();
        jdbcTemplate.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, new String[]{"id"});
            ps.setString(1, rawError);
            ps.setString(2, stack);
            ps.setString(3, parsed.type());
            ps.setString(4, parsed.message());
            ps.setString(5, parsed.file());
            ps.setString(6, parsed.line());
            ps.setString(7, parsed.code());
            ps.setString(8, String.join("||", parsed.possibleReasons()));
            ps.setBoolean(9, matchedFromKb);
            ps.setString(10, kbSummary);
            ps.setString(11, corneliusResponse);
            ps.setString(12, engineUsed);
            ps.setString(13, nodeExecuted);
            ps.setLong(14, timeMs);
            return ps;
        }, keyHolder);
        return keyHolder.getKey() != null ? keyHolder.getKey().longValue() : 0L;
    }

    private Map<String, Object> buildAnalysisPayload(
            long id,
            String rawError,
            String stack,
            ErrorCauseParserService.ParsedErrorDetails parsed,
            boolean matchedFromKb,
            List<MatchedEntry> matches,
            String kbSummary,
            String corneliusResponse,
            String engineUsed,
            String nodeExecuted,
            boolean liveLlm,
            long timeMs,
            String createdAt
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", id);
        payload.put("rawError", rawError);
        payload.put("environmentStack", stack);

        Map<String, String> details = new LinkedHashMap<>();
        details.put("type", parsed.type());
        details.put("message", parsed.message());
        details.put("file", parsed.file());
        details.put("line", parsed.line());
        details.put("code", parsed.code());
        payload.put("details", details);

        payload.put("possibleReasons", parsed.possibleReasons());
        payload.put("matchedFromKb", matchedFromKb);
        payload.put("matchedKbSummary", kbSummary != null ? kbSummary : "");

        List<Map<String, Object>> matchList = matches.stream().map(m -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", m.entry().id());
            item.put("title", m.entry().title());
            item.put("errorType", m.entry().errorType());
            item.put("stackTag", m.entry().stackTag());
            item.put("score", m.score());
            return item;
        }).toList();
        payload.put("matchedEntries", matchList);

        payload.put("corneliusResponse", corneliusResponse);
        payload.put("engineUsed", engineUsed);
        payload.put("nodeExecuted", nodeExecuted);
        payload.put("liveLlm", liveLlm);
        payload.put("timeMs", timeMs);
        payload.put("createdAt", createdAt);
        return payload;
    }

    private String buildPrompt(String environmentOrStack, String retrievedKnowledgeBase, String userErrorMessage) {
        String env = (environmentOrStack == null || environmentOrStack.isBlank())
                ? "Não informado pelo usuário."
                : environmentOrStack.trim();
        String kb = (retrievedKnowledgeBase == null || retrievedKnowledgeBase.isBlank())
                ? "Nenhum registro relevante encontrado na base de erros local."
                : retrievedKnowledgeBase.trim();
        String err = userErrorMessage == null ? "" : userErrorMessage.trim();

        return EXACT_PROMPT_TEMPLATE
                .replace("{{AMBIENTE_OU_STACK}}", env)
                .replace("{{BASE_DE_ERROS_RECUPERADA}}", kb)
                .replace("{{MENSAGEM_DE_ERRO}}", err);
    }

    private String formatForPrompt(List<MatchedEntry> matches) {
        if (matches == null || matches.isEmpty()) {
            return "Nenhum registro relevante encontrado na base de erros local.";
        }
        StringBuilder sb = new StringBuilder();
        int idx = 1;
        for (MatchedEntry m : matches) {
            KnowledgeEntry e = m.entry();
            sb.append("[Registro #").append(idx++).append(" | Relevância: ").append(m.score()).append("]\n");
            sb.append("Título: ").append(e.title()).append("\n");
            sb.append("Tipo: ").append(e.errorType());
            if (e.errorCode() != null && !e.errorCode().isBlank()) {
                sb.append(" | Código: ").append(e.errorCode());
            }
            sb.append(" | Stack: ").append(e.stackTag()).append("\n");
            sb.append("Causa conhecida: ").append(e.rootCause()).append("\n");
            sb.append("Passos de debug/correção: ").append(e.debugSteps()).append("\n");
            sb.append("Verificações extras: ").append(e.verificationChecks()).append("\n\n");
        }
        return sb.toString().trim();
    }

    private String summarizeMatches(List<MatchedEntry> matches) {
        if (matches == null || matches.isEmpty()) return "";
        return matches.stream()
                .map(m -> m.entry().title() + " (" + m.entry().stackTag() + ")")
                .collect(Collectors.joining(" | "));
    }

    private Set<String> tokenize(String text) {
        if (text == null || text.isBlank()) return Set.of();
        return Arrays.stream(text.split("[^a-z0-9_]+"))
                .filter(s -> s.length() >= 3)
                .collect(Collectors.toSet());
    }

    private String safeLower(String val) {
        return val == null ? "" : val.toLowerCase(Locale.ROOT).trim();
    }

    private String cleanLogInput(String raw, int maxLen) {
        if (raw == null) return "";
        String s = raw.replace("\0", "").trim();
        return s.length() > maxLen ? s.substring(0, maxLen) : s;
    }
}
