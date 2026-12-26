// Punto de entrada de la app: crea Vue con Ionic, el router y Pinia.

import { createApp } from 'vue';
import { IonicVue } from '@ionic/vue';
import { createPinia } from 'pinia';

import App from './App.vue';
import router from './router';
import { startTheme } from './composables/useTheme';

/* CSS base que Ionic necesita para funcionar */
import '@ionic/vue/css/core.css';
import '@ionic/vue/css/normalize.css';
import '@ionic/vue/css/structure.css';
import '@ionic/vue/css/typography.css';

/* Utilidades CSS opcionales de Ionic */
import '@ionic/vue/css/padding.css';
import '@ionic/vue/css/flex-utils.css';
import '@ionic/vue/css/display.css';
import '@ionic/vue/css/text-alignment.css';

/* Modo oscuro: lo enciende useTheme.ts */
import '@ionic/vue/css/palettes/dark.class.css';

/* Colores de la app */
import './theme/variables.css';

startTheme();

// Pinia va antes que el router: el guard de rutas usa la sesión
const app = createApp(App).use(IonicVue).use(createPinia()).use(router);

// Al publicar una versión nueva, una app abierta puede pedir una página de la
// versión anterior, que ya no existe: recargar trae la nueva. Máximo una vez por
// minuto, para no recargar sin fin si la falla es otra.
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('outofstock.reload'));
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem('outofstock.reload', String(Date.now()));
  window.location.reload();
});

// Montar cuando el router resolvió la primera ruta (evita parpadeos)
router.isReady().then(() => {
  app.mount('#app');
});
