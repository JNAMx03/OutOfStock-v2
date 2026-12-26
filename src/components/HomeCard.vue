<!-- Tarjeta de Inicio con icono. Al tocarla abre la página donde se resuelve. -->
<template>
  <ion-item class="card" :router-link="to" :router-direction="section ? 'root' : 'forward'" lines="none" detail>
    <IconTile slot="start" :icon="icon" :tone="tone" />
    <ion-label class="ion-text-wrap">
      <h2>{{ title }}</h2>
      <p v-if="text">{{ text }}</p>
    </ion-label>
  </ion-item>
</template>

<script setup lang="ts">
import { IonItem, IonLabel } from '@ionic/vue';
import IconTile from './IconTile.vue';

// section: abre una sección del menú de abajo, no una página encima
defineProps<{ to: string; icon: string; title: string; text?: string; tone?: 'plain' | 'warning'; section?: boolean }>();
</script>

<style scoped>
.card {
  --padding-top: 6px;
  --padding-bottom: 6px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
}

h2 {
  font-weight: 600;
}
</style>
