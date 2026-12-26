<!-- Muestra una clave temporal o un código, con botón para compartirlo o copiarlo -->
<template>
  <div class="secret panel">
    <p class="value">{{ value }}</p>
    <ion-button expand="block" @click="share">
      <ion-icon slot="start" :icon="canShare ? shareSocialOutline : copyOutline" aria-hidden="true" />
      {{ canShare ? 'Compartir' : 'Copiar' }}
    </ion-button>
    <p role="status">{{ status }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonIcon } from '@ionic/vue';
import { copyOutline, shareSocialOutline } from 'ionicons/icons';

const props = defineProps<{ value: string; message: string }>();

const canShare = typeof navigator.share === 'function';
const status = ref('');

async function share() {
  try {
    if (canShare) await navigator.share({ text: props.message });
    else {
      await navigator.clipboard.writeText(props.message);
      status.value = 'Copiado.';
    }
  } catch (error) {
    // Cerrar el menú de compartir no es un error
    if (error instanceof DOMException && error.name === 'AbortError') return;
    status.value = 'No se pudo. Mantén presionado el texto para copiarlo.';
  }
}
</script>

<style scoped>
.secret {
  text-align: center;
}

.panel .value {
  color: var(--ion-text-color, #000);
  margin: 8px 0 16px;
  font-family: ui-monospace, monospace;
  font-size: 1.5rem;
  font-weight: 700;
  user-select: all;
}
</style>
