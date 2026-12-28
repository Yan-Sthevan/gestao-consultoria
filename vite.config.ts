import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// base relativa: o build funciona em qualquer host (Vercel, Netlify, GitHub Pages, subpasta)
export default defineConfig({
  base: './',
  // Tailwind: usado só em src/diagnostico/styles.css
  plugins: [react(), tailwindcss()],
  // @/ = src/ (os componentes da Arc importam assim)
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  build: {
    rolldownOptions: {
      // Páginas: o app (/), o caderno (/caderno/), a consultoria (/consultoria/), o endereço antigo dela (/diagnostico/) a versão leve do caderno para o Kindle (/caderno/kindle/) e o endereço curto das notícias (/caderno/noticias/)
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        caderno: fileURLToPath(new URL('./caderno/index.html', import.meta.url)),
        consultoria: fileURLToPath(new URL('./consultoria/index.html', import.meta.url)),
        diagnostico: fileURLToPath(new URL('./diagnostico/index.html', import.meta.url)),
        noticias: fileURLToPath(new URL('./caderno/noticias/index.html', import.meta.url)),
        kindle: fileURLToPath(new URL('./caderno/kindle/index.html', import.meta.url)),
      },
      output: {
        // Bibliotecas em arquivos próprios: mudam pouco, então o navegador as guarda entre uma versão e outra do app.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/](@supabase)[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/ },
            // só a consultoria usa: fora do vendor, para não pesar nas outras páginas
            { name: 'rotas-diagnostico', test: /node_modules[\\/](react-router|react-router-dom|cookie|cookie-es|set-cookie-parser)[\\/]/ },
            { name: 'vendor', test: /node_modules[\\/]/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 400,
  },
});
