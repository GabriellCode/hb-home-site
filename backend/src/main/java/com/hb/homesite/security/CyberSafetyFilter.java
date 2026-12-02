package com.hb.homesite.security;

import com.hb.homesite.service.DataTreatmentService;
import com.hb.homesite.service.TelemetryAndWarningService;
import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Filtro CyberSafety de Alta Escalabilidade (10 -> 500.000 conexoes simultaneas).
 * Aplica blindagem de cabecalhos HTTP, ocultacao de infraestrutura, rate-limit lock-free
 * e auditoria assincrona no PostgreSQL.
 */
@Component
public class CyberSafetyFilter implements Filter {

    private final TelemetryAndWarningService telemetryService;
    private final DataTreatmentService dataTreatment;

    private static final class RateWindow {
        volatile long windowStartMs = System.currentTimeMillis();
        final AtomicInteger count = new AtomicInteger(0);
    }

    private final Map<String, RateWindow> rateBuckets = new ConcurrentHashMap<>();

    public CyberSafetyFilter(TelemetryAndWarningService telemetryService, DataTreatmentService dataTreatment) {
        this.telemetryService = telemetryService;
        this.dataTreatment = dataTreatment;
    }

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest req = (HttpServletRequest) request;
        HttpServletResponse res = (HttpServletResponse) response;
        long startNs = System.nanoTime();

        // Blindagem CyberSafety de Cabeçalhos HTTP (Zero exposição de servidor/stack)
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader("Referrer-Policy", "no-referrer");
        res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
        res.setHeader("X-XSS-Protection", "0");
        res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'");
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
        res.setHeader("Server", "HB-Opaque-Edge");

        // CORS controlado
        String origin = req.getHeader("Origin");
        if (origin != null && (origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1") || origin.contains("hostinger"))) {
            res.setHeader("Access-Control-Allow-Origin", origin);
            res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-HB-Vault-Token, X-HB-Sentinel-Token");
            res.setHeader("Access-Control-Allow-Credentials", "true");
        }

        if ("OPTIONS".equalsIgnoreCase(req.getMethod())) {
            res.setStatus(HttpServletResponse.SC_NO_CONTENT);
            return;
        }

        String clientIp = extractClientIp(req);
        String uri = req.getRequestURI();
        String query = req.getQueryString();

        // Verifica padrões suspeitos na URL/Query
        if (dataTreatment.containsSuspiciousPattern(uri) || dataTreatment.containsSuspiciousPattern(query)) {
            telemetryService.recordSilentWarning(
                    "WARN-URI-PROBE",
                    "INTRUSION_HEURISTIC",
                    "Tentativa de varredura de rota neutralizada: " + dataTreatment.sanitizeText(uri, 80),
                    "IP mascarado " + dataTreatment.maskIp(clientIp) + " enviou parâmetros fora do padrão esperado.",
                    "A requisição recebeu resposta opaca padronizada sem expor stack trace nem estrutura interna.",
                    88
            );
            res.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            res.setContentType("application/json;charset=UTF-8");
            res.getWriter().write("{\"status\":\"opaque_rejected\"}");
            return;
        }

        // Rate Limiting não-bloqueante por janela de 10 segundos
        long now = System.currentTimeMillis();
        RateWindow bucket = rateBuckets.computeIfAbsent(clientIp, k -> new RateWindow());
        if (now - bucket.windowStartMs > 10_000L) {
            bucket.windowStartMs = now;
            bucket.count.set(0);
        }
        int currentRate = bucket.count.incrementAndGet();
        if (currentRate == 180) {
            telemetryService.recordSilentWarning(
                    "WARN-BURST-TRAFFIC",
                    "RATE_NEAR_THRESHOLD",
                    "Pico de requisições por segundo detectado para sessão única (" + dataTreatment.maskIp(clientIp) + ")",
                    "180 chamadas em janela de 10s — tráfego atendido pelas Virtual Threads mas próximo ao limite de proteção.",
                    "Parece tráfego normal de navegação rápida, porém monitorado preventivamente contra scraping.",
                    71
            );
        }
        if (currentRate > 350) {
            res.setStatus(429);
            res.setContentType("application/json;charset=UTF-8");
            res.getWriter().write("{\"status\":\"rate_limited\"}");
            return;
        }

        try {
            chain.doFilter(request, response);
        } finally {
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            if (uri.startsWith("/api/") && !uri.contains("/admin-console/") && !uri.contains("/sentinel-warnings/")) {
                telemetryService.recordAccessAsync(
                        clientIp,
                        uri,
                        req.getMethod(),
                        req.getHeader("User-Agent"),
                        res.getStatus(),
                        latencyMs
                );
            }
        }
    }

    private String extractClientIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "127.0.0.1";
    }
}
