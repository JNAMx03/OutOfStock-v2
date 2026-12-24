<!-- Página interna: barra con botón de volver, contenido centrado y pie opcional -->
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start"><ion-back-button :default-href="back" text="" /></ion-buttons>
        <ion-title>{{ title }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="box"><slot /></div>
    </ion-content>
    <ion-footer v-if="$slots.footer">
      <ion-toolbar><div class="box footer"><slot name="footer" /></div></ion-toolbar>
    </ion-footer>
  </ion-page>
</template>

<script setup lang="ts">
import { IonBackButton, IonButtons, IonContent, IonFooter, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/vue';

defineProps<{ title: string; back: string }>();
</script>

<style scoped>
.box {
  box-sizing: border-box;
  max-width: 560px;
  margin: 0 auto;
  padding: 16px 16px 32px;
}

.footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-block: 8px;
}

.box :deep(ion-list.list-inset) {
  margin-inline: 0;
}

.box :deep(form),
.box :deep(.stack) {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.box :deep(ion-button) {
  min-height: 48px;
}
</style>
