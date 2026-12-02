package com.hb.homesite.model.serialized;

import java.io.Serial;
import java.io.Serializable;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Pacote de dados pequenos armazenado via Serializacao Nativa do Java (ObjectOutputStream)
 * com filtro de seguranca ObjectInputFilter e criptografia AES-256-GCM + BYTEA no PostgreSQL.
 */
public class SmallDataPacket implements Serializable {
    @Serial
    private static final long serialVersionUID = 20261115001L;

    private final String key;
    private final Map<String, String> attributes;
    private final long updatedAtEpochMs;
    private final int schemaVersion;

    public SmallDataPacket(String key, Map<String, String> attributes) {
        this.key = key;
        this.attributes = new HashMap<>(attributes != null ? attributes : Map.of());
        this.updatedAtEpochMs = Instant.now().toEpochMilli();
        this.schemaVersion = 1;
    }

    public String getKey() {
        return key;
    }

    public Map<String, String> getAttributes() {
        return new HashMap<>(attributes);
    }

    public long getUpdatedAtEpochMs() {
        return updatedAtEpochMs;
    }

    public int getSchemaVersion() {
        return schemaVersion;
    }
}
