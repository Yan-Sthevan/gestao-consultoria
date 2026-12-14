import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// base relativa: o build funciona em qualquer host (Vercel, Netlify, GitHub Pages, subpasta)
export default defineConfig({
  base: './',
  plugins: [react()],
  // @/ = src/ (os componentes da Arc importam assim)
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
