<!-- Marco común de las pantallas de cuenta: franja azul con la marca y una tarjeta con el formulario -->
<template>
  <ion-page>
    <ion-content>
      <div class="brand">
        <ion-icon :icon="beerOutline" aria-hidden="true" />
        <strong>OutOfStock</strong>
        <span>Ventas, fiados e inventario</span>
      </div>
      <div class="box panel">
        <h1>{{ title }}</h1>
        <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
        <slot />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonIcon, IonPage } from '@ionic/vue';
import { beerOutline } from 'ionicons/icons';

defineProps<{ title: string; subtitle?: string }>();
</script>

<style scoped>
.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: calc(28px + env(safe-area-inset-top)) 16px 64px;
  background: var(--app-bar);
  color: #fff;
}

.brand ion-icon {
  font-size: 2.8rem;
}

.brand strong {
  font-size: 1.5rem;
}

/* La tarjeta se monta un poco sobre la franja azul */
.box {
  position: relative;
  box-sizing: border-box;
  width: calc(100% - 32px);
  max-width: 420px;
  margin: -40px auto 32px;
  padding: 20px 16px;
}

h1 {
  margin: 0;
  font-size: 1.4rem;
}

.subtitle {
  margin-top: 8px;
  line-height: 1.5;
}

.box :deep(form),
.box :deep(.stack) {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 16px;
}

.box :deep(ion-button) {
  margin: 0;
  min-height: 48px;
}
</style>
