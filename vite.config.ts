import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativo: funciona en GitHub Pages (/saintbit-mate/) y en cualquier hosting
export default defineConfig({
  base: './',
  plugins: [react()],
  test: { environment: 'node' },
});
