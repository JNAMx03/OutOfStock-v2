// vitest.config.ts
// Configuración de las pruebas unitarias (Vitest).
// Separada de vite.config.ts para que las pruebas no carguen la PWA ni el build.

import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Valores falsos: las pruebas corren igual sin .env.local (GitHub) y nunca tocan la base real
    env: {
      VITE_SUPABASE_URL: 'http://localhost:1',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_pruebas',
    },
    // jsdom simula un navegador (window, document, IndexedDB no incluido)
    environment: 'jsdom',
    include: ['tests/unit/**/*.spec.ts', 'tests/db/**/*.spec.ts', 'tests/functions/**/*.spec.ts'],
  },
});
