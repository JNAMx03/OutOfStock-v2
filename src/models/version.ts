/** "0.2.0 · 26 dic 2026". Los dos valores los pone Vite al compilar (vite.config.ts). */
export const APP_VERSION = `${__APP_VERSION__} · ${new Date(__BUILD_DATE__).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })}`;
