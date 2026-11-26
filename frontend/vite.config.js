import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server reuses the backend's local certificate, so the browser talks to
// https://localhost:5173 and a token is never sent over plain HTTP.
const keyFile = fileURLToPath(new URL('../backend/config/ssl/key.pem', import.meta.url));
const certFile = fileURLToPath(new URL('../backend/config/ssl/cert.pem', import.meta.url));
const hasCertificate = fs.existsSync(keyFile) && fs.existsSync(certFile);

// Without a certificate the backend falls back to plain HTTP, so the proxy follows it.
const apiTarget = hasCertificate ? 'https://localhost:5000' : 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    https: hasCertificate
      ? { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) }
      : undefined,
    proxy: {
      // Every request to /api is passed on to the Express API. The browser only ever talks to
      // one origin, and the React code can use short paths like /api/v1/gigs.
      '/api': {
        target: apiTarget,
        changeOrigin: true,
        // The local certificate is self-signed, so the proxy is told to accept it.
        secure: false,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    css: false,
    coverage: {
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/test/**', 'src/**/*.test.{js,jsx}', 'src/main.jsx'],
    },
  },
});
