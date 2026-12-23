<!-- Muestra una clave temporal o un código, con botón para compartirlo o copiarlo -->
<template>
  <div class="secret">
    <p class="value">{{ value }}</p>
    <ion-button expand="block" @click="share">{{ canShare ? 'Compartir' : 'Copiar' }}</ion-button>
    <p role="status">{{ status }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton } from '@ionic/vue';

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

.value {
  margin: 8px 0 16px;
  font-family: ui-monospace, monospace;
  font-size: 1.5rem;
  font-weight: 700;
  user-select: all;
}
</style>
