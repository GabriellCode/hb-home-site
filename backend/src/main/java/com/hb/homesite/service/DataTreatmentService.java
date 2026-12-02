package com.hb.homesite.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.regex.Pattern;

/**
 * Servico Central de Tratamento de Dados em Java antes da persistencia no PostgreSQL.
 * Garante sanitizacao contra XSS/SQLi, criptografia AES-256-GCM e anonimizacao SHA-256.
 */
@Service
public class DataTreatmentService {

    private static final Pattern SUSPICIOUS_PAYLOAD = Pattern.compile(
            "(?i)(<script|javascript:|onerror=|onload=|union\\s+select|drop\\s+table|insert\\s+into|--\\s|;\\s*shutdown|\\.\\./|/etc/passwd|cmd\\.exe)"
    );

    private final byte[] aesKeyBytes;
    private final SecureRandom secureRandom = new SecureRandom();

    public DataTreatmentService(@Value("${hb.security.aes-secret:HBHeadBlackQuantumVaultKey2026!!}") String secret) {
        this.aesKeyBytes = sha256Bytes(secret);
    }

    public String sanitizeText(String raw, int maxLength) {
        if (raw == null) return "";
        String cleaned = raw
                .replace("\0", "")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#x27;")
                .trim();
        if (cleaned.length() > maxLength) {
            cleaned = cleaned.substring(0, maxLength);
        }
        return cleaned;
    }

    public boolean containsSuspiciousPattern(String input) {
        if (input == null || input.isBlank()) return false;
        return SUSPICIOUS_PAYLOAD.matcher(input).find();
    }

    public String maskIp(String ip) {
        if (ip == null || ip.isBlank()) return "0.0.0.x";
        String clean = ip.trim();
        if (clean.contains(".")) {
            String[] parts = clean.split("\\.");
            if (parts.length == 4) {
                return parts[0] + "." + parts[1] + ".***.*** (" + sha256Hex(clean).substring(0, 6) + ")";
            }
        }
        return "ipv6-node (" + sha256Hex(clean).substring(0, 8) + ")";
    }

    public String encryptAesGcm(String plainText) {
        if (plainText == null) return "";
        try {
            byte[] iv = new byte[12];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            SecretKeySpec keySpec = new SecretKeySpec(aesKeyBytes, "AES");
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(plainText.getBytes(StandardCharsets.UTF_8));
            byte[] combined = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);
            return Base64.getEncoder().encodeToString(combined);
        } catch (Exception e) {
            return sha256Hex(plainText);
        }
    }

    public byte[] encryptBytes(byte[] plainBytes) {
        try {
            byte[] iv = new byte[12];
            secureRandom.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            SecretKeySpec keySpec = new SecretKeySpec(aesKeyBytes, "AES");
            cipher.init(Cipher.ENCRYPT_MODE, keySpec, new GCMParameterSpec(128, iv));
            byte[] encrypted = cipher.doFinal(plainBytes);
            byte[] combined = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, combined, 0, iv.length);
            System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);
            return combined;
        } catch (Exception e) {
            throw new IllegalStateException("Falha na criptografia de serializacao Java", e);
        }
    }

    public byte[] decryptBytes(byte[] combined) {
        try {
            byte[] iv = new byte[12];
            System.arraycopy(combined, 0, iv, 0, 12);
            byte[] cipherText = new byte[combined.length - 12];
            System.arraycopy(combined, 12, cipherText, 0, cipherText.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            SecretKeySpec keySpec = new SecretKeySpec(aesKeyBytes, "AES");
            cipher.init(Cipher.DECRYPT_MODE, keySpec, new GCMParameterSpec(128, iv));
            return cipher.doFinal(cipherText);
        } catch (Exception e) {
            throw new IllegalStateException("Falha na descriptografia de serializacao Java", e);
        }
    }

    public String sha256Hex(String input) {
        byte[] digest = sha256Bytes(input != null ? input : "");
        StringBuilder sb = new StringBuilder(digest.length * 2);
        for (byte b : digest) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    public String sha256Hex(byte[] bytes) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(bytes);
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return "000000";
        }
    }

    private byte[] sha256Bytes(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return md.digest(input.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return new byte[32];
        }
    }
}
