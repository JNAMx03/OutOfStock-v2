<!-- Marco común de las pantallas de cuenta: título, texto y formulario centrado -->
<template>
  <ion-page>
    <ion-content>
      <div class="box">
        <p class="brand">OutOfStock</p>
        <h1>{{ title }}</h1>
        <p v-if="subtitle" class="subtitle">{{ subtitle }}</p>
        <slot />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { IonContent, IonPage } from '@ionic/vue';

defineProps<{ title: string; subtitle?: string }>();
</script>

<style scoped>
.box {
  box-sizing: border-box;
  max-width: 420px;
  margin: 0 auto;
  padding: max(32px, env(safe-area-inset-top)) 20px 32px;
}

.brand {
  margin: 0 0 24px;
  color: var(--ion-color-primary);
  font-weight: 700;
}

h1 {
  margin: 0 0 8px;
  font-size: 1.6rem;
}

.subtitle {
  margin: 0 0 24px;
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
