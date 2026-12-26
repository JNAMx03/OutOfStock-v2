// vite.config.ts
// Configuración de Vite: servidor de desarrollo, build de producción y PWA.
// Las pruebas tienen su propia configuración en vitest.config.ts.

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { VitePWA } from 'vite-plugin-pwa';

// Vite pone estos valores dentro de la app al compilar. Si faltan en Cloudflare,
// es mejor que falle la publicación a publicar una app que no abre.
if (process.env.WORKERS_CI && !(process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en "Build variables and secrets" de Cloudflare');
}

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Lo que se ve en Más y en Configuración (src/models/version.ts)
  define: { __APP_VERSION__: JSON.stringify(version), __BUILD_DATE__: JSON.stringify(new Date().toISOString()) },

  plugins: [
    vue(),
    VitePWA({
      // El service worker se actualiza solo cuando hay una versión nueva
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png'],
      manifest: {
        name: 'OutOfStock',
        short_name: 'OutOfStock',
        description: 'Inventario, ventas, fiados y caja para tu negocio',
        lang: 'es',
        theme_color: '#185fa5',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          // 'maskable': Android puede recortarlo en círculo; el dibujo cabe en el centro
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // La app (HTML, JS, CSS, íconos) queda guardada para abrir sin internet.
        // Los DATOS no se guardan aquí: los maneja la app en IndexedDB (carpetas db/ y sync/).
        // Por eso NO hay reglas de caché para las llamadas a Supabase.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
    }),
  ],

  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  build: {
    rolldownOptions: {
      // Logs en producción: el build elimina console.log / info / debug.
      // Se CONSERVAN console.warn y console.error para diagnosticar fallas reales.
      // (Los `debugger` los quita el minificador por defecto.) En `npm run dev` no se quita nada.
      treeshake: {
        manualPureFunctions: ['console.log', 'console.info', 'console.debug'],
      },
      output: {
        // El núcleo de Vue y Supabase van en archivos con nombre fijo para que el
        // navegador los guarde entre versiones. El código propio se divide solo,
        // por página, según los import() del router.
        // Ionic NO se agrupa a propósito: así carga aparte los componentes que no
        // se usan al inicio (agruparlo subía la carga inicial ~20 KB comprimidos).
        manualChunks(id: string) {
          if (!id.includes('/node_modules/')) return undefined;
          if (/\/node_modules\/(vue|@vue|vue-router|pinia)\//.test(id)) return 'vue-core';
          if (id.includes('/node_modules/@supabase/')) return 'supabase';
          return undefined;
        },
      },
    },
    // El archivo principal incluye el núcleo de Ionic (~1,1 MB, ~230 KB comprimido).
    // Avisar solo si algún archivo pasa de 1200 KB, para notar si crece de más.
    chunkSizeWarningLimit: 1200,
  },

  server: {
    port: 5173,
    host: true, // Accesible desde la red local (para probar en el celular)
  },
});
