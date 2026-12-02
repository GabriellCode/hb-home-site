package com.hb.homesite.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Servico de Telemetria, Auditoria de Acessos, Painel de Bugs e Canal Separado de Warnings
 * (anomalias silenciosas que parecem nao ser bugs em tempo de execucao).
 */
@Service
public class TelemetryAndWarningService {

    private final JdbcTemplate jdbcTemplate;
    private final DataTreatmentService dataTreatment;

    private final AtomicLong totalRequestsServed = new AtomicLong(0);
    private final AtomicInteger currentConcurrentUsers = new AtomicInteger(1);
    private final AtomicInteger peakConcurrentUsers = new AtomicInteger(12);
    private final Map<String, Long> activeSessionsWindow = new ConcurrentHashMap<>();

    public TelemetryAndWarningService(JdbcTemplate jdbcTemplate, DataTreatmentService dataTreatment) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataTreatment = dataTreatment;
    }

    public void recordAccessAsync(String rawIp, String path, String method, String userAgent, int statusCode, long latencyMs) {
        totalRequestsServed.incrementAndGet();
        long now = System.currentTimeMillis();
        String sessionFingerprint = dataTreatment.sha256Hex(rawIp + "|" + userAgent).substring(0, 16);
        activeSessionsWindow.put(sessionFingerprint, now);

        // Clean expired sessions older than 5 minutes
        activeSessionsWindow.entrySet().removeIf(e -> (now - e.getValue()) > 300_000L);
        int active = Math.max(1, activeSessionsWindow.size());
        currentConcurrentUsers.set(active);
        peakConcurrentUsers.updateAndGet(prev -> Math.max(prev, active));

        Thread.ofVirtual().start(() -> {
            try {
                String masked = dataTreatment.maskIp(rawIp);
                String encrypted = dataTreatment.encryptAesGcm(rawIp);
                String cleanPath = dataTreatment.sanitizeText(path, 240);
                String cleanMethod = dataTreatment.sanitizeText(method, 12);
                String cleanUa = dataTreatment.sanitizeText(userAgent != null ? userAgent : "Unknown", 240);

                jdbcTemplate.update(
                        "INSERT INTO access_logs (ip_masked, ip_encrypted, path, method, user_agent, status_code, latency_ms) VALUES (?, ?, ?, ?, ?, ?, ?)",
                        masked, encrypted, cleanPath, cleanMethod, cleanUa, statusCode, latencyMs
                );

                // Se a requisição demorou mais de 900ms mas retornou 200 OK, gera um Warning silencioso ("parece não ser bug")
                if (statusCode == 200 && latencyMs > 900) {
                    recordSilentWarning(
                            "WARN-LATENCY-200OK",
                            "SUBTLE_PERFORMANCE_DRIFT",
                            "Resposta HTTP 200 OK com latência acima do limiar ideal (" + latencyMs + "ms) em " + cleanPath,
                            "Thread virtual completou ciclo sem exceção, porém excedeu budget de 900ms.",
                            "Não gera erro visível ao usuário (HTTP 200 OK entregue), mas indica contenção momentânea de I/O.",
                            62
                    );
                }
            } catch (Exception ignored) {}
        });
    }

    public void recordBug(String code, String title, String detail, String module, String severity) {
        Thread.ofVirtual().start(() -> {
            try {
                jdbcTemplate.update(
                        "INSERT INTO bug_reports (code, title, detail_sanitized, module, severity, status) VALUES (?, ?, ?, ?, ?, ?)",
                        dataTreatment.sanitizeText(code, 38),
                        dataTreatment.sanitizeText(title, 175),
                        dataTreatment.sanitizeText(detail, 1000),
                        dataTreatment.sanitizeText(module, 75),
                        dataTreatment.sanitizeText(severity, 24),
                        "OPEN"
                );
            } catch (Exception ignored) {}
        });
    }

    public void recordSilentWarning(String code, String category, String summary, String trace, String seemingNormalReason, int anomalyScore) {
        Thread.ofVirtual().start(() -> {
            try {
                jdbcTemplate.update(
                        "INSERT INTO silent_warnings (warning_code, category, summary, technical_trace, seeming_normal_reason, anomaly_score, acknowledged) VALUES (?, ?, ?, ?, ?, ?, FALSE)",
                        dataTreatment.sanitizeText(code, 45),
                        dataTreatment.sanitizeText(category, 60),
                        dataTreatment.sanitizeText(summary, 210),
                        dataTreatment.sanitizeText(trace, 1000),
                        dataTreatment.sanitizeText(seemingNormalReason, 600),
                        Math.max(10, Math.min(99, anomalyScore))
                );
            } catch (Exception ignored) {}
        });
    }

    public List<Map<String, Object>> getRecentAccessLogs(int limit) {
        return jdbcTemplate.query(
                "SELECT id, ip_masked, path, method, user_agent, status_code, latency_ms, created_at FROM access_logs ORDER BY id DESC LIMIT ?",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", rs.getLong("id"));
                    row.put("ipMasked", rs.getString("ip_masked"));
                    row.put("path", rs.getString("path"));
                    row.put("method", rs.getString("method"));
                    row.put("userAgent", rs.getString("user_agent"));
                    row.put("statusCode", rs.getInt("status_code"));
                    row.put("latencyMs", rs.getLong("latency_ms"));
                    Timestamp ts = rs.getTimestamp("created_at");
                    row.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    return row;
                },
                limit
        );
    }

    public List<Map<String, Object>> getBugReports() {
        return jdbcTemplate.query(
                "SELECT id, code, title, detail_sanitized, module, severity, status, created_at FROM bug_reports ORDER BY id DESC LIMIT 50",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", rs.getLong("id"));
                    row.put("code", rs.getString("code"));
                    row.put("title", rs.getString("title"));
                    row.put("detail", rs.getString("detail_sanitized"));
                    row.put("module", rs.getString("module"));
                    row.put("severity", rs.getString("severity"));
                    row.put("status", rs.getString("status"));
                    Timestamp ts = rs.getTimestamp("created_at");
                    row.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    return row;
                }
        );
    }

    public void updateBugStatus(long id, String status) {
        jdbcTemplate.update(
                "UPDATE bug_reports SET status = ? WHERE id = ?",
                dataTreatment.sanitizeText(status, 24),
                id
        );
    }

    public List<Map<String, Object>> getSilentWarnings() {
        return jdbcTemplate.query(
                "SELECT id, warning_code, category, summary, technical_trace, seeming_normal_reason, anomaly_score, acknowledged, created_at FROM silent_warnings ORDER BY id DESC LIMIT 60",
                (rs, rowNum) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("id", rs.getLong("id"));
                    row.put("warningCode", rs.getString("warning_code"));
                    row.put("category", rs.getString("category"));
                    row.put("summary", rs.getString("summary"));
                    row.put("technicalTrace", rs.getString("technical_trace"));
                    row.put("seemingNormalReason", rs.getString("seeming_normal_reason"));
                    row.put("anomalyScore", rs.getInt("anomaly_score"));
                    row.put("acknowledged", rs.getBoolean("acknowledged"));
                    Timestamp ts = rs.getTimestamp("created_at");
                    row.put("createdAt", ts != null ? ts.toInstant().toString() : Instant.now().toString());
                    return row;
                }
        );
    }

    public int getUnacknowledgedWarningsCount() {
        Integer c = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM silent_warnings WHERE acknowledged = FALSE", Integer.class);
        return c != null ? c : 0;
    }

    public void acknowledgeWarning(long id) {
        jdbcTemplate.update("UPDATE silent_warnings SET acknowledged = TRUE WHERE id = ?", id);
    }

    public Map<String, Object> getScalabilityMetrics() {
        Map<String, Object> m = new LinkedHashMap<>();
        long freeMem = Runtime.getRuntime().freeMemory();
        long totalMem = Runtime.getRuntime().totalMemory();
        long maxMem = Runtime.getRuntime().maxMemory();
        m.put("virtualThreadsActive", true);
        m.put("maxCapacityTarget", 500_000);
        m.put("minBaselineTarget", 10);
        m.put("currentActiveSessions", currentConcurrentUsers.get());
        m.put("peakConcurrentSessions", peakConcurrentUsers.get());
        m.put("totalRequestsServed", totalRequestsServed.get());
        m.put("jvmUsedMb", (totalMem - freeMem) / (1024 * 1024));
        m.put("jvmMaxMb", maxMem / (1024 * 1024));
        m.put("unacknowledgedWarnings", getUnacknowledgedWarningsCount());
        return m;
    }
}
