import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveBackendTarget() {
  if (process.env.VITE_BACKEND_URL) {
    return process.env.VITE_BACKEND_URL;
  }
  if (process.env.BACKEND_PORT) {
    return `http://127.0.0.1:${process.env.BACKEND_PORT}`;
  }
  try {
    const markerPath = path.resolve(__dirname, '../backend/data/active-port.txt');
    if (fs.existsSync(markerPath)) {
      const port = fs.readFileSync(markerPath, 'utf8').trim();
      if (/^\d{4,5}$/.test(port)) {
        return `http://127.0.0.1:${port}`;
      }
    }
  } catch {
    // Fallback para porta padrao
  }
  return 'http://127.0.0.1:8085';
}

const backendTarget = resolveBackendTarget();
const preferredFrontendPort = Number(process.env.FRONTEND_PORT || 5173);

// CyberSafety Build Config: Zero sourcemaps, obfuscated chunk names, auto-port & dynamic proxy
export default defineConfig({
  plugins: [react()],
  server: {
    port: preferredFrontendPort,
    strictPort: false, // Troca automaticamente (5174, 5175...) se a porta estiver em uso
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
        secure: false
      }
    }
  },
  build: {
    sourcemap: false,
    minify: 'esbuild',
    target: 'es2020',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/hb-[hash].js',
        chunkFileNames: 'assets/hb-[hash].js',
        assetFileNames: 'assets/hb-[hash].[ext]'
      }
    }
  }
});
