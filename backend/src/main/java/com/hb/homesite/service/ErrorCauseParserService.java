package com.hb.homesite.service;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser estruturado do projeto ErrorCause integrado ao Cornelius.AI.
 * Extrai Tipo, Mensagem, Arquivo, Linha, Codigo e Possiveis Motivos de logs e stack traces
 * (Java, Spring Boot, JavaFX, React/Node.js, PostgreSQL, Python).
 */
@Service
public class ErrorCauseParserService {

    public record ParsedErrorDetails(
            String type,
            String message,
            String file,
            String line,
            String code,
            List<String> possibleReasons
    ) {}

    private static final Pattern JAVA_EXCEPTION_PATTERN = Pattern.compile(
            "(?:Caused by:\\s*)?([a-zA-Z0-9_.$]*(?:Exception|Error|Throwable))(?::\\s*(.*))?");

    private static final Pattern JS_ERROR_PATTERN = Pattern.compile(
            "\\b((?:Type|Reference|Syntax|Range|URI|Eval|Aggregate|Internal|Axios|Fetch)?Error):\\s*(.+)");

    private static final Pattern PYTHON_ERROR_PATTERN = Pattern.compile(
            "\\b([A-Z][a-zA-Z0-9_]*(?:Error|Exception|Warning)):\\s*(.+)");

    private static final Pattern JAVA_STACK_LOC = Pattern.compile(
            "\\(([A-Za-z0-9_$-]+\\.(?:java|kt|groovy)):(\\d+)\\)");

    private static final Pattern JS_STACK_LOC = Pattern.compile(
            "(?:at\\s+.*?\\(?|in\\s+)([\\w./\\\\-]+\\.(?:js|jsx|ts|tsx|mjs|cjs|vue)):(\\d+)(?::\\d+)?");

    private static final Pattern PYTHON_STACK_LOC = Pattern.compile(
            "File\\s+\"([^\"]+)\",\\s+line\\s+(\\d+)");

    private static final Pattern ERROR_CODE_PATTERN = Pattern.compile(
            "(?:SQLState[:\\s]*([0-9A-Z]{5})|\\b(ERR_[A-Z0-9_]+|ECONNREFUSED|ENOTFOUND|EADDRINUSE|EACCES|ENOENT|ETIMEDOUT|CORS|40[0-9]|50[0-9])\\b|\\bcode[:=\\s]+([A-Z0-9_-]{3,20}))",
            Pattern.CASE_INSENSITIVE);

    public ParsedErrorDetails parse(String rawError) {
        if (rawError == null || rawError.isBlank()) {
            return new ParsedErrorDetails("Não identificado", "Nenhum log informado", "—", "—", "—", defaultReasons());
        }

        String normalized = rawError.replace("\r\n", "\n").trim();
        String[] lines = normalized.split("\n");

        String type = "Erro não classificado";
        String message = lines[0].trim();
        String file = "—";
        String line = "—";
        String code = "—";

        // 1. Detect exception/error type & message (prefer Caused by in Java stack traces)
        for (int i = lines.length - 1; i >= 0; i--) {
            String l = lines[i].trim();
            if (l.startsWith("Caused by:")) {
                Matcher m = JAVA_EXCEPTION_PATTERN.matcher(l);
                if (m.find()) {
                    type = simplifyClassName(m.group(1));
                    message = m.group(2) != null && !m.group(2).isBlank() ? m.group(2).trim() : l;
                    break;
                }
            }
        }

        if ("Erro não classificado".equals(type)) {
            for (String l : lines) {
                String trimmed = l.trim();
                Matcher jsM = JS_ERROR_PATTERN.matcher(trimmed);
                if (jsM.find()) {
                    type = jsM.group(1);
                    message = jsM.group(2).trim();
                    break;
                }
                Matcher javaM = JAVA_EXCEPTION_PATTERN.matcher(trimmed);
                if (javaM.find()) {
                    type = simplifyClassName(javaM.group(1));
                    message = javaM.group(2) != null && !javaM.group(2).isBlank() ? javaM.group(2).trim() : trimmed;
                    break;
                }
                Matcher pyM = PYTHON_ERROR_PATTERN.matcher(trimmed);
                if (pyM.find()) {
                    type = pyM.group(1);
                    message = pyM.group(2).trim();
                    break;
                }
            }
        }

        // 2. Detect file & line
        Matcher javaLoc = JAVA_STACK_LOC.matcher(normalized);
        if (javaLoc.find()) {
            file = javaLoc.group(1);
            line = javaLoc.group(2);
        } else {
            Matcher jsLoc = JS_STACK_LOC.matcher(normalized);
            if (jsLoc.find()) {
                file = jsLoc.group(1);
                line = jsLoc.group(2);
            } else {
                Matcher pyLoc = PYTHON_STACK_LOC.matcher(normalized);
                if (pyLoc.find()) {
                    file = pyLoc.group(1);
                    line = pyLoc.group(2);
                }
            }
        }

        // 3. Detect error code
        Matcher codeM = ERROR_CODE_PATTERN.matcher(normalized);
        if (codeM.find()) {
            for (int g = 1; g <= codeM.groupCount(); g++) {
                if (codeM.group(g) != null && !codeM.group(g).isBlank()) {
                    code = codeM.group(g).toUpperCase();
                    break;
                }
            }
        }

        if (message.length() > 220) {
            message = message.substring(0, 217) + "...";
        }

        List<String> reasons = inferPossibleReasons(normalized.toLowerCase(), type.toLowerCase());
        return new ParsedErrorDetails(type, message, file, line, code, reasons);
    }

    private String simplifyClassName(String fullName) {
        if (fullName == null) return "Erro";
        int idx = fullName.lastIndexOf('.');
        return idx >= 0 && idx < fullName.length() - 1 ? fullName.substring(idx + 1) : fullName;
    }

    private List<String> inferPossibleReasons(String lowerText, String lowerType) {
        Set<String> reasons = new LinkedHashSet<>();

        if (lowerText.contains("syntax") || lowerText.contains("unexpected token") || lowerText.contains("parseerror") || lowerText.contains("expected")) {
            reasons.add("Erro de sintaxe");
        }
        if (lowerText.contains("module not found") || lowerText.contains("classnotfound") || lowerText.contains("noclassdeffound")
                || lowerText.contains("cannot find module") || lowerText.contains("unsatisfieddependency") || lowerText.contains("nosuchbeandefinition")) {
            reasons.add("Dependência ausente");
        }
        if (lowerText.contains("nullpointer") || lowerText.contains("undefined") || lowerText.contains("is not defined")
                || lowerText.contains("cannot read properties of null") || lowerText.contains("cannot read properties of undefined")) {
            reasons.add("Variável indefinida ou nula");
        }
        if (lowerText.contains("401") || lowerText.contains("403") || lowerText.contains("unauthorized")
                || lowerText.contains("forbidden") || lowerText.contains("eacces") || lowerText.contains("permission denied")
                || lowerText.contains("jwt") || lowerText.contains("jti") || lowerText.contains("accessdenied")) {
            reasons.add("Permissão negada / Autenticação");
        }
        if (lowerText.contains("econnrefused") || lowerText.contains("cors") || lowerText.contains("fetch")
                || lowerText.contains("axios") || lowerText.contains("timeout") || lowerText.contains("500")
                || lowerText.contains("502") || lowerText.contains("503") || lowerText.contains("404") || lowerText.contains("connection refused")) {
            reasons.add("Falha na requisição / Conexão");
        }
        if (lowerText.contains("psql") || lowerText.contains("postgres") || lowerText.contains("sql")
                || lowerText.contains("constraint") || lowerText.contains("relation") || lowerText.contains("duplicate key")) {
            reasons.add("Erro de banco de dados / SQL");
        }
        if (lowerText.contains("eaddrinuse") || lowerText.contains("address already in use") || lowerText.contains("port")) {
            reasons.add("Conflito de porta / Ambiente");
        }
        if (lowerType.contains("illegalargument") || lowerType.contains("validation") || lowerText.contains("400")) {
            reasons.add("Parâmetro ou payload inválido");
        }

        if (reasons.isEmpty()) {
            return defaultReasons();
        }
        return new ArrayList<>(reasons);
    }

    public List<String> defaultReasons() {
        return List.of(
                "Erro de sintaxe",
                "Dependência ausente",
                "Variável indefinida",
                "Permissão negada",
                "Falha na requisição"
        );
    }
}
