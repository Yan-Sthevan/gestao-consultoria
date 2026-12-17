import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// base relativa: o build funciona em qualquer host (Vercel, Netlify, GitHub Pages, subpasta)
export default defineConfig({
  base: './',
  plugins: [react()],
  // @/ = src/ (os componentes da Arc importam assim)
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rolldownOptions: {
      // Páginas: o app (/), o caderno (/caderno/) e a versão leve do caderno para o Kindle (/caderno/kindle/)
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        caderno: fileURLToPath(new URL('./caderno/index.html', import.meta.url)),
        kindle: fileURLToPath(new URL('./caderno/kindle/index.html', import.meta.url)),
      },
      output: {
        // Bibliotecas em arquivos próprios: mudam pouco, então o navegador as guarda entre uma versão e outra do app.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/](@supabase)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 400,
  },
});
