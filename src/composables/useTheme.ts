// Apariencia: clara, oscura o la del celular. La elección queda guardada en este celular.

import { ref, watch } from 'vue';

export type Theme = 'auto' | 'light' | 'dark';
export const THEMES: Record<Theme, string> = { auto: 'Automática', light: 'Clara', dark: 'Oscura' };

const KEY = 'outofstock.theme';
const saved = localStorage.getItem(KEY);
export const theme = ref<Theme>(saved === 'light' || saved === 'dark' ? saved : 'auto');

/** Se llama una vez, antes de mostrar la app */
export function startTheme(): void {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const apply = () => {
    const dark = theme.value === 'dark' || (theme.value === 'auto' && system.matches);
    document.documentElement.classList.toggle('ion-palette-dark', dark);
    // También el teclado, las barras y los campos del navegador
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  };
  apply();
  system.addEventListener('change', apply);
  watch(theme, (value) => {
    localStorage.setItem(KEY, value);
    apply();
  });
}
