<!-- Menú fijo de abajo. En Vender no sale, para no perder una venta a medias por un toque. -->
<template>
  <nav aria-label="Menú principal">
    <a v-for="t in tabs" :key="t.path" :href="t.path" :aria-current="t.path === current ? 'page' : undefined" @click.prevent="go(t.path)">
      <ion-icon :icon="t.icon" aria-hidden="true" />
      <span>{{ t.label }}</span>
    </a>
  </nav>
</template>

<script setup lang="ts">
import { IonIcon, useIonRouter } from '@ionic/vue';
import { useMenu } from '@/composables/useMenu';

const { current } = defineProps<{ current: string }>();
const { tabs } = useMenu();
const ionRouter = useIonRouter();

function go(path: string) {
  if (path === current) return;
  // Vender se abre encima y tiene botón de volver; las demás cambian de sección
  if (path === '/vender') ionRouter.push(path);
  else ionRouter.navigate(path, 'root', 'push');
}
</script>

<style scoped>
nav {
  display: flex;
  max-width: 560px;
  margin: 0 auto;
}

a {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  min-height: 56px;
  color: var(--app-muted);
  font-size: 0.75rem;
  text-decoration: none;
}

ion-icon {
  font-size: 1.5rem;
}

a[aria-current] {
  color: var(--ion-color-primary);
  font-weight: 700;
}
</style>
