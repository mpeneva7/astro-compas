import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { pwaPlugin } from './scripts/pwa-plugin.ts';

export default defineConfig({
  // Relative base: the build works from any sub-folder (GitHub Pages, file shares, Capacitor, Tauri).
  base: './',
  plugins: [react(), pwaPlugin()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
  },
  server: { host: true },
});
