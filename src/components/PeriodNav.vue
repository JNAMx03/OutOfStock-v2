<!-- Flechas para ver períodos anteriores. El modelo dice cuántos atrás (0 = el actual). -->
<template>
  <div class="when">
    <ion-button fill="clear" aria-label="Anterior" :disabled="disabled" @click="back++">
      <ion-icon slot="icon-only" :icon="chevronBackOutline" aria-hidden="true" />
    </ion-button>
    <strong aria-live="polite">{{ label }}</strong>
    <ion-button fill="clear" aria-label="Siguiente" :disabled="disabled || back === 0" @click="back--">
      <ion-icon slot="icon-only" :icon="chevronForwardOutline" aria-hidden="true" />
    </ion-button>
  </div>
</template>

<script setup lang="ts">
import { IonButton, IonIcon } from '@ionic/vue';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';

defineProps<{ label: string; disabled?: boolean }>();
const back = defineModel<number>({ required: true });
</script>

<style scoped>
.when {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-block: 8px;
}
</style>
