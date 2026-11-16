import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'html2pdf.js/dist/html2pdf.bundle.min.js': fileURLToPath(
        new URL('./node_modules/html2pdf.js/dist/html2pdf.bundle.min.js', import.meta.url),
      ),
      'html2pdf.js': fileURLToPath(new URL('./src/shared/utils/html2pdfShim.ts', import.meta.url)),
    },
  },
  server: { 
    // En desarrollo, las peticiones a /api se reenvían al backend local (puerto por defecto de NestJS).
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
