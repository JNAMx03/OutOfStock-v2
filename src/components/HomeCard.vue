<!-- Tarjeta de Inicio con icono. Al tocarla abre la página donde se resuelve. -->
<template>
  <ion-item :class="['card', tone]" :router-link="to" lines="none" detail>
    <div slot="start" class="icon"><ion-icon :icon="icon" aria-hidden="true" /></div>
    <ion-label class="ion-text-wrap">
      <h2>{{ title }}</h2>
      <p v-if="text">{{ text }}</p>
    </ion-label>
  </ion-item>
</template>

<script setup lang="ts">
import { IonIcon, IonItem, IonLabel } from '@ionic/vue';

withDefaults(defineProps<{ to: string; icon: string; title: string; text?: string; tone?: 'plain' | 'warning' }>(), { tone: 'plain' });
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

.icon {
  display: grid;
  width: 42px;
  height: 42px;
  margin-inline-end: 12px;
  border-radius: 12px;
  background: rgba(var(--ion-color-primary-rgb), 0.14);
  color: var(--ion-color-primary);
  font-size: 1.4rem;
  place-items: center;
}

.warning .icon {
  background: rgba(var(--ion-color-warning-rgb), 0.25);
  color: var(--ion-text-color, #000);
}
</style>
