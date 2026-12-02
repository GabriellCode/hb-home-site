package com.hb.homesite.controller;

import com.hb.homesite.config.PostgresDatabaseManager;
import com.hb.homesite.service.CorneliusGatewayService;
import com.hb.homesite.service.DataTreatmentService;
import com.hb.homesite.service.ErrorCauseService;
import com.hb.homesite.service.JavaSerializationVault;
import com.hb.homesite.service.TelemetryAndWarningService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Controlador Opaco CyberSafety da HB Head Black.
 * Nenhuma chave de API, senha, IP interno ou regra de negocio sensivel e exposta ao navegador.
 */
@RestController
@RequestMapping("/api/v1")
public class OpaqueGatewayController {

    private final JdbcTemplate jdbcTemplate;
    private final PostgresDatabaseManager dbManager;
    private final DataTreatmentService dataTreatment;
    private final JavaSerializationVault serializationVault;
    private final TelemetryAndWarningService telemetryService;
    private final CorneliusGatewayService corneliusGateway;
    private final ErrorCauseService errorCauseService;

    @Value("${hb.security.admin-user:gabriell}")
    private String adminUser;

    @Value("${hb.security.admin-pass:HB@HeadBlack2026}")
    private String adminPass;

    @Value("${hb.security.sentinel-key:CORNELIUS-SENTINEL-2026}")
    private String sentinelKey;

    // Sessões autenticadas em memória (token -> expiração epochMs)
    private final Map<String, Long> adminSessions = new ConcurrentHashMap<>();
    private final Map<String, Long> sentinelSessions = new ConcurrentHashMap<>();

    public OpaqueGatewayController(
            JdbcTemplate jdbcTemplate,
            PostgresDatabaseManager dbManager,
            DataTreatmentService dataTreatment,
            JavaSerializationVault serializationVault,
            TelemetryAndWarningService telemetryService,
            CorneliusGatewayService corneliusGateway,
            ErrorCauseService errorCauseService
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.dbManager = dbManager;
        this.dataTreatment = dataTreatment;
        this.serializationVault = serializationVault;
        this.telemetryService = telemetryService;
        this.corneliusGateway = corneliusGateway;
        this.errorCauseService = errorCauseService;
    }

    // =========================================================================
    // 1. BOOTSTRAP PUBLICO SANITIZADO (Projetos Base, Quem Somos, Links Sociais)
    // =========================================================================
    @GetMapping("/public/bootstrap")
    public Map<String, Object> getPublicBootstrap(HttpServletRequest req) {
        Map<String, Object> resp = new LinkedHashMap<>();

        // Projetos Base vindos do PostgreSQL e tratados pelo Java
        List<Map<String, Object>> projects = jdbcTemplate.query(
                "SELECT slug, name, tagline, description, language, github_url, architecture_tags FROM projects_catalog ORDER BY sort_order ASC",
                (rs, rowNum) -> {
                    Map<String, Object> p = new LinkedHashMap<>();
                    p.put("slug", rs.getString("slug"));
                    p.put("name", rs.getString("name"));
                    p.put("tagline", rs.getString("tagline"));
                    p.put("description", rs.getString("description"));
                    p.put("language", rs.getString("language"));
                    p.put("githubUrl", rs.getString("github_url"));
                    p.put("tags", Arrays.asList(rs.getString("architecture_tags").split("\\s*•\\s*")));
                    return p;
                }
        );
        resp.put("projects", projects);

        // Quem Somos (Gabriell Cavalcanti Correia / GabriellCode / HB HeadBlack | Tech & Security)
        Map<String, Object> founder = new LinkedHashMap<>();
        founder.put("name", "Gabriell Cavalcanti Correia");
        founder.put("handle", "GabriellCode");
        founder.put("roles", List.of("Fundador", "CEO", "Responsável Técnico", "Programador"));
        founder.put("nationality", "Brasileiro");
        founder.put("location", "Camaragibe, Pernambuco — Brasil");
        founder.put("company", "HB HeadBlack | Tech & Security (HB HeadBlack LTDA)");
        founder.put("slogan", "\"Do código ao componente.\" — Performance e proteção para você.");
        founder.put("pillars", "Hardware • Software • Cyber");
        founder.put("githubUrl", "https://github.com/GabriellCode");
        founder.put("corneliusRepoUrl", "https://github.com/GabriellCode/Cornelius-AI");
        founder.put("bio", "A HB HeadBlack | Tech & Security é uma empresa de tecnologia e segurança da informação projetada para entregar soluções digitais e físicas de alta performance. Atuamos no desenvolvimento de sites e aplicativos para qualquer modelo de negócio — incluindo blogs, lojas virtuais (e-commerce), plataformas SaaS e portais sob medida — aliados à segurança completa de aplicações web e à engenharia e manutenção de hardware.");
        resp.put("founder", founder);

        // Canais Oficiais (armazenados via Serialização Nativa do Java no backend!)
        resp.put("channels", serializationVault.getPacketAttributes("social_links"));

        // Status Resumido e Opaco do Cluster Cornelius
        resp.put("cornelius", corneliusGateway.fetchSanitizedClusterStatus());

        return resp;
    }

    // =========================================================================
    // 2. PONTE CORNELIUS.AI (Execução Local ou no Notebook i7 2th, 8GB RAM, SSD)
    // =========================================================================
    @GetMapping("/cornelius/status")
    public Map<String, Object> getCorneliusStatus() {
        return corneliusGateway.fetchSanitizedClusterStatus();
    }

    @PostMapping("/cornelius/chat")
    public ResponseEntity<Map<String, Object>> chatWithCornelius(@RequestBody Map<String, String> payload) {
        String message = payload != null ? payload.get("message") : "";
        String mode = payload != null ? payload.getOrDefault("mode", "AUTO") : "AUTO";
        if (message == null || message.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Mensagem vazia"));
        }
        Map<String, Object> result = corneliusGateway.sendChatMessageToCornelius(message, mode);
        return ResponseEntity.ok(result);
    }

    // =========================================================================
    // 2B. MODULO ERRORCAUSE NO CORNELIUS (Deteccao de Erros, Historico & Base RAG)
    // =========================================================================
    @PostMapping("/errorcause/analyze")
    public ResponseEntity<Map<String, Object>> analyzeErrorWithCornelius(@RequestBody Map<String, String> payload) {
        String errorText = payload != null ? payload.get("errorText") : "";
        String stack = payload != null ? payload.getOrDefault("environmentStack", "") : "";
        String mode = payload != null ? payload.getOrDefault("mode", "NOTEBOOK") : "NOTEBOOK";
        if (errorText == null || errorText.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Cole uma mensagem de erro ou stack trace para o Cornelius analisar."));
        }
        Map<String, Object> result = errorCauseService.analyzeError(errorText, stack, mode);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/errorcause/history")
    public List<Map<String, Object>> getErrorCauseHistory() {
        return errorCauseService.getHistory(30);
    }

    @DeleteMapping("/errorcause/history/{id}")
    public ResponseEntity<Map<String, Object>> deleteErrorCauseHistory(@PathVariable long id) {
        boolean removed = errorCauseService.deleteHistory(id);
        return ResponseEntity.ok(Map.of("deleted", removed));
    }

    @GetMapping("/errorcause/knowledge-base")
    public List<ErrorCauseService.KnowledgeEntry> getErrorCauseKnowledgeBase() {
        return errorCauseService.listKnowledgeBase();
    }

    @PostMapping("/errorcause/knowledge-base")
    public ResponseEntity<?> createErrorCauseKnowledgeEntry(@RequestBody Map<String, String> body) {
        try {
            ErrorCauseService.KnowledgeEntry created = errorCauseService.createKnowledgeEntry(body != null ? body : Map.of());
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @DeleteMapping("/errorcause/knowledge-base/{id}")
    public ResponseEntity<Map<String, Object>> deleteErrorCauseKnowledgeEntry(@PathVariable long id) {
        boolean removed = errorCauseService.deleteKnowledgeEntry(id);
        return ResponseEntity.ok(Map.of("deleted", removed));
    }

    // =========================================================================
    // 3. TELEMETRIA CLIENT-SIDE & DETECTOR DE ANOMALIAS SILENCIOSAS (WARNINGS)
    // =========================================================================
    @PostMapping("/telemetry/signal")
    public Map<String, Object> receiveTelemetrySignal(@RequestBody Map<String, String> body, HttpServletRequest req) {
        String type = body != null ? body.getOrDefault("type", "NAVIGATION") : "NAVIGATION";
        String detail = body != null ? body.getOrDefault("detail", "") : "";
        String path = body != null ? body.getOrDefault("path", "/") : "/";

        if ("DEVTOOLS_INSPECT_ATTEMPT".equalsIgnoreCase(type) || "ANOMALOUS_INTERACTION".equalsIgnoreCase(type)) {
            telemetryService.recordSilentWarning(
                    "WARN-CLIENT-INSPECT",
                    "CLIENT_PROBING_SIGNAL",
                    "Sinal de inspeção ou latência atípica no cliente em " + dataTreatment.sanitizeText(path, 60),
                    "Detalhe sanitizado: " + dataTreatment.sanitizeText(detail, 180) + " | Origem: " + dataTreatment.maskIp(req.getRemoteAddr()),
                    "Não bloqueia a navegação do usuário (parece não ser um bug), mas gera Warning na rota secreta de monitoramento.",
                    74
            );
        } else if ("CLIENT_RUNTIME_ERROR".equalsIgnoreCase(type)) {
            telemetryService.recordBug(
                    "ERR-UI-RUNTIME",
                    "Exceção capturada pelo ErrorBoundary no Frontend",
                    detail,
                    "React-Frontend",
                    "HIGH"
            );
        } else {
            telemetryService.recordAccessAsync(
                    req.getRemoteAddr(),
                    path,
                    "VIEW",
                    req.getHeader("User-Agent"),
                    200,
                    12L
            );
        }
        return Map.of("ack", true);
    }

    // =========================================================================
    // 4. LOGIN E PAINEL DE ADMINS (/hb-admin -> Acessos, Bugs, Configs, Serialização)
    // =========================================================================
    @PostMapping("/vault-auth/login")
    public ResponseEntity<Map<String, Object>> loginAdmin(@RequestBody Map<String, String> creds, HttpServletRequest req) {
        String username = creds != null ? creds.getOrDefault("username", "").trim() : "";
        String password = creds != null ? creds.getOrDefault("password", "").trim() : "";
        String mode = creds != null ? creds.getOrDefault("scope", "ADMIN") : "ADMIN";

        if ("SENTINEL".equalsIgnoreCase(mode)) {
            boolean validSentinel = (adminUser.equalsIgnoreCase(username) && adminPass.equals(password))
                    || sentinelKey.equals(password);
            if (validSentinel) {
                String token = UUID.randomUUID().toString() + "-" + dataTreatment.sha256Hex(Instant.now().toString()).substring(0, 16);
                sentinelSessions.put(token, System.currentTimeMillis() + 7_200_000L);
                return ResponseEntity.ok(Map.of(
                        "authenticated", true,
                        "sentinelToken", token,
                        "scope", "SENTINEL_WARNINGS"
                ));
            }
        } else {
            if (adminUser.equalsIgnoreCase(username) && adminPass.equals(password)) {
                String token = UUID.randomUUID().toString() + "-" + dataTreatment.sha256Hex(Instant.now().toString()).substring(0, 16);
                adminSessions.put(token, System.currentTimeMillis() + 7_200_000L);
                // Também gera token para o túnel de warnings caso o admin queira saltar de um para outro
                sentinelSessions.put(token, System.currentTimeMillis() + 7_200_000L);
                return ResponseEntity.ok(Map.of(
                        "authenticated", true,
                        "vaultToken", token,
                        "adminName", "Gabriell Cavalcanti (CEO)",
                        "unacknowledgedWarnings", telemetryService.getUnacknowledgedWarningsCount()
                ));
            }
        }

        // Falha de login gera um Warning silencioso na outra rota!
        telemetryService.recordSilentWarning(
                "WARN-AUTH-ATTEMPT",
                "AUTH_ANOMALY",
                "Tentativa de autenticação com credencial divergente no cofre (" + dataTreatment.sanitizeText(mode, 16) + ")",
                "Origem mascarada: " + dataTreatment.maskIp(req.getRemoteAddr()) + " | Usuário informado: " + dataTreatment.sanitizeText(username, 40),
                "A API respondeu 401 padronizado sem travar o serviço, mas alertou o canal de Warnings.",
                82
        );
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("authenticated", false, "error", "Credenciais inválidas"));
    }

    @GetMapping("/admin-console/overview")
    public ResponseEntity<Map<String, Object>> getAdminOverview(
            @RequestHeader(value = "X-HB-Vault-Token", required = false) String token
    ) {
        if (!isValidSession(adminSessions, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Sessão expirada ou não autorizada"));
        }

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("databaseEngine", dbManager.getActiveEngineDescription());
        data.put("nativePostgresConnected", dbManager.isConnectedToNativePostgres());
        data.put("scalability", telemetryService.getScalabilityMetrics());
        data.put("accessLogs", telemetryService.getRecentAccessLogs(40));
        data.put("bugs", telemetryService.getBugReports());
        data.put("serializedPackets", serializationVault.listSerializedPacketsSummary());
        data.put("clusterConfig", serializationVault.getPacketAttributes("cornelius_cluster_config"));
        data.put("socialConfig", serializationVault.getPacketAttributes("social_links"));
        data.put("warningChannelHint", "/sentinel-warnings");
        data.put("pendingWarningsCount", telemetryService.getUnacknowledgedWarningsCount());
        return ResponseEntity.ok(data);
    }

    @PostMapping("/admin-console/bugs")
    public ResponseEntity<Map<String, Object>> manageBug(
            @RequestHeader(value = "X-HB-Vault-Token", required = false) String token,
            @RequestBody Map<String, Object> body
    ) {
        if (!isValidSession(adminSessions, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Não autorizado"));
        }
        String action = String.valueOf(body.getOrDefault("action", "CREATE"));
        if ("RESOLVE".equalsIgnoreCase(action) && body.get("id") != null) {
            long id = Long.parseLong(String.valueOf(body.get("id")));
            telemetryService.updateBugStatus(id, "RESOLVED");
        } else {
            telemetryService.recordBug(
                    String.valueOf(body.getOrDefault("code", "BUG-MANUAL")),
                    String.valueOf(body.getOrDefault("title", "Anomalia registrada manualmente")),
                    String.valueOf(body.getOrDefault("detail", "Registrado pelo painel de controle.")),
                    String.valueOf(body.getOrDefault("module", "Core-System")),
                    String.valueOf(body.getOrDefault("severity", "MEDIUM"))
            );
        }
        return ResponseEntity.ok(Map.of("success", true, "bugs", telemetryService.getBugReports()));
    }

    @PostMapping("/admin-console/config")
    public ResponseEntity<Map<String, Object>> updateClusterAndSocialConfig(
            @RequestHeader(value = "X-HB-Vault-Token", required = false) String token,
            @RequestBody Map<String, String> body
    ) {
        if (!isValidSession(adminSessions, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Não autorizado"));
        }

        Map<String, String> cluster = new LinkedHashMap<>(serializationVault.getPacketAttributes("cornelius_cluster_config"));
        if (body.containsKey("notebookNodeUrl")) cluster.put("notebookNodeUrl", body.get("notebookNodeUrl"));
        if (body.containsKey("localNodeUrl")) cluster.put("localNodeUrl", body.get("localNodeUrl"));
        if (body.containsKey("activeMode")) cluster.put("activeMode", body.get("activeMode"));
        if (body.containsKey("ollamaBaseUrl")) cluster.put("ollamaBaseUrl", body.get("ollamaBaseUrl"));
        if (body.containsKey("ollamaModel")) cluster.put("ollamaModel", body.get("ollamaModel"));
        serializationVault.saveSmallPacket("cornelius_cluster_config", cluster);

        Map<String, String> social = new LinkedHashMap<>(serializationVault.getPacketAttributes("social_links"));
        if (body.containsKey("discordUrl")) social.put("discordUrl", body.get("discordUrl"));
        serializationVault.saveSmallPacket("social_links", social);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "clusterConfig", cluster,
                "socialConfig", social,
                "serializedPackets", serializationVault.listSerializedPacketsSummary()
        ));
    }

    // =========================================================================
    // 5. CAMINHO SEPARADO DE WARNINGS ("erros que parecem não ser bugs")
    //    Rota Independente: /sentinel-warnings -> /api/v1/sentinel-warnings/*
    // =========================================================================
    @GetMapping("/sentinel-warnings/feed")
    public ResponseEntity<Map<String, Object>> getSentinelWarningsFeed(
            @RequestHeader(value = "X-HB-Sentinel-Token", required = false) String token
    ) {
        if (!isValidSession(sentinelSessions, token) && !isValidSession(adminSessions, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Acesso restrito ao túnel Sentinel Warnings"));
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("warnings", telemetryService.getSilentWarnings());
        resp.put("unacknowledgedCount", telemetryService.getUnacknowledgedWarningsCount());
        resp.put("scalability", telemetryService.getScalabilityMetrics());
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/sentinel-warnings/ack")
    public ResponseEntity<Map<String, Object>> acknowledgeSilentWarning(
            @RequestHeader(value = "X-HB-Sentinel-Token", required = false) String token,
            @RequestBody Map<String, Object> body
    ) {
        if (!isValidSession(sentinelSessions, token) && !isValidSession(adminSessions, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Não autorizado"));
        }
        if (body != null && body.get("id") != null) {
            long id = Long.parseLong(String.valueOf(body.get("id")));
            telemetryService.acknowledgeWarning(id);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "warnings", telemetryService.getSilentWarnings(),
                "unacknowledgedCount", telemetryService.getUnacknowledgedWarningsCount()
        ));
    }

    @PostMapping("/sentinel-warnings/simulate")
    public ResponseEntity<Map<String, Object>> simulateSilentWarning(
            @RequestHeader(value = "X-HB-Sentinel-Token", required = false) String token,
            @RequestBody(required = false) Map<String, String> body
    ) {
        if (!isValidSession(sentinelSessions, token) && !isValidSession(adminSessions, token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Não autorizado"));
        }
        String customSummary = (body != null && body.get("summary") != null && !body.get("summary").isBlank())
                ? body.get("summary")
                : "Desvio sutil de tempo de resposta no nó i7-2th (8GB RAM / SSD) — HTTP 200 OK entregue com jitter de 310ms";
        telemetryService.recordSilentWarning(
                "WARN-SIM-" + (System.currentTimeMillis() % 10000),
                "SILENT_NON_BUG_ANOMALY",
                customSummary,
                "Detectado pelo motor heurístico Java 21 durante verificação de integridade entre Serialização Nativa e PostgreSQL.",
                "Não dispara exceção nem erro visual ao usuário final (parece não ser um bug), mas emite alerta imediato neste canal exclusivo de Warnings.",
                79
        );
        try { Thread.sleep(80); } catch (InterruptedException ignored) {}
        return ResponseEntity.ok(Map.of(
                "success", true,
                "warnings", telemetryService.getSilentWarnings(),
                "unacknowledgedCount", telemetryService.getUnacknowledgedWarningsCount()
        ));
    }

    private boolean isValidSession(Map<String, Long> map, String token) {
        if (token == null || token.isBlank()) return false;
        Long exp = map.get(token);
        if (exp == null) return false;
        if (System.currentTimeMillis() > exp) {
            map.remove(token);
            return false;
        }
        return true;
    }
}
