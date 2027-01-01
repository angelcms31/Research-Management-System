import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' so the built site also runs from any static folder (HashRouter is used for routing).
// optimizeDeps: these load on first use, so prepare them at the start. Otherwise the page reloads during the first Excel export.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5181, strictPort: true },
  optimizeDeps: { include: ['chart.js', 'write-excel-file/browser'] },
});
