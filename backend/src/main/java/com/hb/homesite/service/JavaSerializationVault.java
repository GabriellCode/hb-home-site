package com.hb.homesite.service;

import com.hb.homesite.model.serialized.SmallDataPacket;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Motor de Serializacao Nativa do Java (ObjectOutputStream / ObjectInputStream)
 * para armazenamento ultra-rapido e seguro de dados pequenos no backend,
 * sincronizado com coluna BYTEA no PostgreSQL e arquivo binario .ser criptografado.
 */
@Service
public class JavaSerializationVault {

    private static final ObjectInputFilter SAFE_FILTER = ObjectInputFilter.Config.createFilter(
            "com.hb.homesite.model.serialized.**;java.util.**;java.lang.**;!*"
    );

    private final JdbcTemplate jdbcTemplate;
    private final DataTreatmentService dataTreatment;
    private final Map<String, SmallDataPacket> memoryCache = new ConcurrentHashMap<>();
    private final Path localSerFile = Paths.get("data", "hb_small_vault.ser");

    @Value("${hb.cornelius.primary-node:http://127.0.0.1:8080}")
    private String defaultPrimaryNode;

    @Value("${hb.cornelius.secondary-notebook:http://192.168.1.7:8080}")
    private String defaultNotebookNode;

    public JavaSerializationVault(JdbcTemplate jdbcTemplate, DataTreatmentService dataTreatment) {
        this.jdbcTemplate = jdbcTemplate;
        this.dataTreatment = dataTreatment;
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(localSerFile.getParent());
        } catch (IOException ignored) {}

        loadAllFromPostgresAndDisk();

        if (!memoryCache.containsKey("social_links")) {
            saveSmallPacket("social_links", Map.of(
                    "discordUrl", "https://discord.gg/cornelius-hb",
                    "discordStatus", "Bot @Cornelius Ativo • Link Oficial Configurável",
                    "instagramHb", "https://www.instagram.com/hb.headblack/",
                    "instagramCornelius", "https://www.instagram.com/corneliusai.1/",
                    "whatsappNumber", "5581991422131",
                    "whatsappDisplay", "(81) 99142-2131",
                    "githubCornelius", "https://github.com/GabriellCode/Cornelius-AI",
                    "githubFounder", "https://github.com/GabriellCode"
            ));
        }

        if (!memoryCache.containsKey("cornelius_cluster_config")) {
            saveSmallPacket("cornelius_cluster_config", Map.of(
                    "activeMode", "AUTO_HYBRID",
                    "localNodeUrl", defaultPrimaryNode,
                    "notebookNodeUrl", defaultNotebookNode,
                    "notebookSpecs", "Intel Core i7 (2ª Geração) • 8GB RAM DDR3 • SSD SATA III • Java 21 Virtual Threads",
                    "preferredProvider", "HYBRID_GEMINI_OLLAMA",
                    "ollamaBaseUrl", "http://127.0.0.1:11434",
                    "ollamaModel", "llama3.2:latest"
            ));
        }
    }

    public synchronized SmallDataPacket saveSmallPacket(String key, Map<String, String> attributes) {
        String cleanKey = dataTreatment.sanitizeText(key, 100);
        Map<String, String> sanitizedMap = new LinkedHashMap<>();
        if (attributes != null) {
            attributes.forEach((k, v) -> sanitizedMap.put(
                    dataTreatment.sanitizeText(k, 80),
                    v != null ? v.trim() : ""
            ));
        }

        SmallDataPacket packet = new SmallDataPacket(cleanKey, sanitizedMap);
        memoryCache.put(cleanKey, packet);

        byte[] rawSerialized = serializeToBytes(packet);
        byte[] encryptedBytes = dataTreatment.encryptBytes(rawSerialized);
        String checksum = dataTreatment.sha256Hex(encryptedBytes);

        // Persist in PostgreSQL BYTEA
        try {
            int updated = jdbcTemplate.update(
                    "UPDATE serialized_packets SET payload_bytes = ?, checksum_sha256 = ?, byte_size = ?, updated_at = CURRENT_TIMESTAMP WHERE packet_key = ?",
                    encryptedBytes, checksum, encryptedBytes.length, cleanKey
            );
            if (updated == 0) {
                jdbcTemplate.update(
                        "INSERT INTO serialized_packets (packet_key, payload_bytes, checksum_sha256, byte_size) VALUES (?, ?, ?, ?)",
                        cleanKey, encryptedBytes, checksum, encryptedBytes.length
                );
            }
        } catch (Exception ignored) {}

        // Persist snapshot in local .ser file
        persistDiskSnapshot();
        return packet;
    }

    public SmallDataPacket getSmallPacket(String key) {
        return memoryCache.get(key);
    }

    public Map<String, String> getPacketAttributes(String key) {
        SmallDataPacket pkt = memoryCache.get(key);
        return pkt != null ? pkt.getAttributes() : Map.of();
    }

    public List<Map<String, Object>> listSerializedPacketsSummary() {
        List<Map<String, Object>> list = new ArrayList<>();
        for (Map.Entry<String, SmallDataPacket> entry : memoryCache.entrySet()) {
            SmallDataPacket pkt = entry.getValue();
            byte[] serialized = serializeToBytes(pkt);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("key", pkt.getKey());
            item.put("entriesCount", pkt.getAttributes().size());
            item.put("serializedBytes", serialized.length);
            item.put("updatedAtEpochMs", pkt.getUpdatedAtEpochMs());
            item.put("checksum", dataTreatment.sha256Hex(serialized).substring(0, 16));
            list.add(item);
        }
        return list;
    }

    private byte[] serializeToBytes(SmallDataPacket packet) {
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream();
             ObjectOutputStream oos = new ObjectOutputStream(bos)) {
            oos.writeObject(packet);
            oos.flush();
            return bos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Erro ao serializar SmallDataPacket em Java", e);
        }
    }

    private SmallDataPacket deserializeFromBytes(byte[] rawBytes) {
        try (ByteArrayInputStream bis = new ByteArrayInputStream(rawBytes);
             ObjectInputStream ois = new ObjectInputStream(bis)) {
            ois.setObjectInputFilter(SAFE_FILTER);
            Object obj = ois.readObject();
            if (obj instanceof SmallDataPacket pkt) {
                return pkt;
            }
            throw new InvalidClassException("Classe nao autorizada na desserializacao Java");
        } catch (Exception e) {
            throw new IllegalStateException("Falha na desserializacao segura Java", e);
        }
    }

    private void persistDiskSnapshot() {
        try (ByteArrayOutputStream bos = new ByteArrayOutputStream();
             ObjectOutputStream oos = new ObjectOutputStream(bos)) {
            oos.writeInt(memoryCache.size());
            for (SmallDataPacket pkt : memoryCache.values()) {
                oos.writeObject(pkt);
            }
            oos.flush();
            byte[] encrypted = dataTreatment.encryptBytes(bos.toByteArray());
            Files.write(localSerFile, encrypted);
        } catch (Exception ignored) {}
    }

    private void loadAllFromPostgresAndDisk() {
        try {
            List<byte[]> rows = jdbcTemplate.query(
                    "SELECT payload_bytes FROM serialized_packets",
                    (rs, rowNum) -> rs.getBytes("payload_bytes")
            );
            for (byte[] enc : rows) {
                try {
                    byte[] raw = dataTreatment.decryptBytes(enc);
                    SmallDataPacket pkt = deserializeFromBytes(raw);
                    memoryCache.put(pkt.getKey(), pkt);
                } catch (Exception ignored) {}
            }
        } catch (Exception ignored) {}

        if (memoryCache.isEmpty() && Files.exists(localSerFile)) {
            try {
                byte[] enc = Files.readAllBytes(localSerFile);
                byte[] raw = dataTreatment.decryptBytes(enc);
                try (ByteArrayInputStream bis = new ByteArrayInputStream(raw);
                     ObjectInputStream ois = new ObjectInputStream(bis)) {
                    ois.setObjectInputFilter(SAFE_FILTER);
                    int count = ois.readInt();
                    for (int i = 0; i < count; i++) {
                        Object obj = ois.readObject();
                        if (obj instanceof SmallDataPacket pkt) {
                            memoryCache.put(pkt.getKey(), pkt);
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
    }
}
