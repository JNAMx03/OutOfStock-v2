// Punto de entrada de la app: crea Vue con Ionic, el router y Pinia.

import { createApp } from 'vue';
import { IonicVue } from '@ionic/vue';
import { createPinia } from 'pinia';

import App from './App.vue';
import router from './router';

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

/* Modo oscuro según el sistema del celular */
import '@ionic/vue/css/palettes/dark.system.css';

/* Colores de la app */
import './theme/variables.css';

// Pinia va antes que el router: el guard de rutas usa la sesión
const app = createApp(App).use(IonicVue).use(createPinia()).use(router);

// Montar cuando el router resolvió la primera ruta (evita parpadeos)
router.isReady().then(() => {
  app.mount('#app');
});
