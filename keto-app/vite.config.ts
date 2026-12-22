import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative Pfade: die gebaute App läuft auch aus einem Unterordner.
  base: './',
  plugins: [react()],
  resolve: {
    // Nur für jsPDF-Funktionen nötig, die die App nicht nutzt (HTML-/SVG-Import).
    alias: { html2canvas: '/src/lib/empty.ts', dompurify: '/src/lib/empty.ts', canvg: '/src/lib/empty.ts' },
  },
});
