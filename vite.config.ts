import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: o build funciona em qualquer host (Vercel, Netlify, GitHub Pages, subpasta)
export default defineConfig({
  base: './',
  plugins: [react()],
});
