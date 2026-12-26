<!-- Componente raíz: IonApp + el contenedor donde el router muestra cada página -->
<template>
  <ion-app>
    <ion-router-outlet />
  </ion-app>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useRoute } from 'vue-router';
import { IonApp, IonRouterOutlet, useIonRouter } from '@ionic/vue';
import { redirectFor } from '@/router/access';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const route = useRoute();
const ionRouter = useIonRouter();
const session = useSessionStore();
useOutboxStore().start();

// Si su acceso cambia con la app abierta (sale, entra a un negocio, o el dueño lo
// desactiva o reactiva), llevarlo a la página que le toca. En las páginas de
// invitado no: el formulario de login navega cuando termina.
const PATHS = { Login: '/login', NewPassword: '/nueva-clave', Onboarding: '/bienvenida', Home: '/' } as const;
watch(() => session.status, (status) => {
  const access = route.meta.access ?? 'member';
  if (access === 'guest') return;
  const target = redirectFor(access, status);
  if (target) ionRouter.navigate(PATHS[target], 'root', 'replace');
});
</script>
