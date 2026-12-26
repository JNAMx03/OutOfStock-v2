<!-- Icono, o la primera letra de un nombre, en un cuadro de color suave -->
<template>
  <span :class="tone"><ion-icon v-if="icon" :icon="icon" aria-hidden="true" /><b v-else aria-hidden="true">{{ [...(name ?? '').trim()][0]?.toUpperCase() }}</b></span>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue';

withDefaults(defineProps<{ icon?: string; name?: string; tone?: 'plain' | 'warning' }>(), { tone: 'plain' });
</script>

<style scoped>
span {
  display: grid;
  flex: none;
  width: 42px;
  height: 42px;
  margin-inline-end: 12px;
  border-radius: 12px;
  background: rgba(var(--ion-color-primary-rgb), 0.14);
  color: var(--ion-color-primary);
  font-size: 1.4rem;
  place-items: center;
}

.warning {
  background: rgba(var(--ion-color-warning-rgb), 0.25);
  color: var(--ion-text-color, #000);
}
</style>
