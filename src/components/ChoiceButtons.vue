<!-- Escoger una opción entre dos o tres, cada una con su icono -->
<template>
  <div class="choices" role="group" :aria-label="label">
    <button v-for="o in options" :key="o.value" type="button" :aria-pressed="model === o.value" :disabled="disabled" @click="model = o.value">
      <ion-icon :icon="o.icon" aria-hidden="true" />
      {{ o.label }}
    </button>
  </div>
</template>

<script setup lang="ts" generic="T extends string">
import { IonIcon } from '@ionic/vue';

defineProps<{ label: string; options: readonly { value: T; label: string; icon: string }[]; disabled?: boolean }>();
const model = defineModel<T>({ required: true });
</script>

<style scoped>
.choices {
  display: grid;
  gap: 8px;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
}

button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 2px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
  background: var(--ion-item-background);
  color: inherit;
  font: inherit;
  font-size: 0.85rem;
}

[aria-pressed='true'] {
  border-color: var(--ion-color-primary);
  box-shadow: inset 0 0 0 1px var(--ion-color-primary);
  font-weight: 600;
}

ion-icon {
  color: var(--ion-color-primary);
  font-size: 1.6rem;
}
</style>
