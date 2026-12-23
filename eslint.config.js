// eslint.config.js
// Reglas de calidad de código (formato "flat config" de ESLint 9+).

import pluginVue from 'eslint-plugin-vue';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';

export default defineConfigWithVueTs(
  {
    name: 'app/archivos',
    files: ['**/*.{ts,mts,vue}'],
  },
  {
    name: 'app/ignorados',
    ignores: ['dist/**', 'dev-dist/**', 'coverage/**', '.wrangler/**', 'node_modules/**'],
  },
  pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,
  {
    name: 'app/reglas',
    rules: {
      // Ionic usa el atributo slot="..." de los Web Components
      'vue/no-deprecated-slot-attribute': 'off',
    },
  },
);
