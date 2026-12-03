package com.hb.homesite;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

@SpringBootApplication
public class HbHomeSiteApplication {

    private static final int DEFAULT_PORT = 8085;
    private static final int MAX_PORT_SCAN = 50;

    public static void main(String[] args) {
        System.setProperty("java.awt.headless", "true");

        int preferredPort = resolvePreferredPort(args);
        int selectedPort = findAvailablePort(preferredPort, MAX_PORT_SCAN);

        if (selectedPort != preferredPort) {
            System.out.printf(
                    "[HB-PORT-AUTO] Porta %d em uso — alternando Backend Spring Boot automaticamente para a porta %d.%n",
                    preferredPort,
                    selectedPort
            );
        }

        writeActivePortMarker(selectedPort);
        System.setProperty("server.port", String.valueOf(selectedPort));

        SpringApplication.run(HbHomeSiteApplication.class, args);
    }

    private static int resolvePreferredPort(String[] args) {
        for (String arg : args) {
            if (arg != null && arg.startsWith("--server.port=")) {
                Integer parsed = tryParsePort(arg.substring("--server.port=".length()));
                if (parsed != null) return parsed;
            }
        }
        String sysPort = System.getProperty("server.port");
        Integer parsedSys = tryParsePort(sysPort);
        if (parsedSys != null) return parsedSys;

        String envPort = System.getenv("PORT");
        Integer parsedEnv = tryParsePort(envPort);
        if (parsedEnv != null) return parsedEnv;

        return DEFAULT_PORT;
    }

    private static Integer tryParsePort(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            int p = Integer.parseInt(value.trim());
            return (p >= 1024 && p <= 65535) ? p : null;
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private static int findAvailablePort(int startPort, int maxAttempts) {
        for (int port = startPort; port < startPort + maxAttempts && port <= 65535; port++) {
            if (isPortFree(port)) {
                return port;
            }
        }
        // Fallback: porta efemera garantida pelo SO
        try (ServerSocket socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        } catch (IOException e) {
            return startPort;
        }
    }

    private static boolean isPortFree(int port) {
        // Verifica tanto 0.0.0.0 quanto 127.0.0.1 sem reuseAddress para deteccao confiavel no Windows
        try (ServerSocket wildcard = new ServerSocket()) {
            wildcard.setReuseAddress(false);
            wildcard.bind(new InetSocketAddress(InetAddress.getByName("0.0.0.0"), port), 1);
            try (ServerSocket loopback = new ServerSocket()) {
                loopback.setReuseAddress(false);
                loopback.bind(new InetSocketAddress(InetAddress.getByName("127.0.0.1"), port), 1);
            } catch (IOException ignored) {
                // Em alguns SOs, bind em 0.0.0.0 ja bloqueia 127.0.0.1 — sinal de que o wildcard conseguiu reservar
            }
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    private static void writeActivePortMarker(int port) {
        try {
            Path marker = Paths.get("data", "active-port.txt");
            Files.createDirectories(marker.getParent());
            Files.writeString(marker, String.valueOf(port), StandardCharsets.UTF_8);
        } catch (Exception ignored) {
        }
    }
}
