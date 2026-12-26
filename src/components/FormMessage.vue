<!-- Mensaje de error o aviso de un formulario; los lectores de pantalla lo anuncian -->
<template>
  <p v-if="text" :class="kind" :role="kind === 'error' ? 'alert' : 'status'">
    <ion-icon :icon="kind === 'error' ? alertCircleOutline : informationCircleOutline" aria-hidden="true" />
    <span>{{ text }}</span>
  </p>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue';
import { alertCircleOutline, informationCircleOutline } from 'ionicons/icons';

withDefaults(defineProps<{ text: string; kind?: 'error' | 'info' }>(), { kind: 'error' });
</script>

<style scoped>
/* Aparte, para que cada página pueda ponerle su propio margen */
p {
  margin: 0;
}

p.error,
p.info {
  display: flex;
  gap: 8px;
  padding: 12px;
  border-radius: 8px;
  background: rgba(var(--ion-color-primary-rgb), 0.15);
  color: var(--ion-text-color, #000);
  line-height: 1.4;
}

p.error {
  background: rgba(var(--ion-color-danger-rgb), 0.15);
}

ion-icon {
  flex: none;
  font-size: 1.3rem;
}
</style>
