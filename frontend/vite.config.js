import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// CyberSafety Build Config: Zero sourcemaps, obfuscated chunk names, opaque proxy
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8085',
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
