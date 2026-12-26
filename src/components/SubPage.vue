<!-- Página interna: barra de título, contenido centrado y pie opcional.
     Con "back" lleva botón de volver; sin él es una sección y lleva el menú de abajo. -->
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons v-if="back" slot="start"><ion-back-button :default-href="back" text="" /></ion-buttons>
        <ion-title>{{ title }}</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="box"><slot /></div>
    </ion-content>
    <ion-footer v-if="$slots.footer || !back">
      <ion-toolbar>
        <div v-if="$slots.footer" class="box footer"><slot name="footer" /></div>
        <BottomNav v-if="!back" :current="section" />
      </ion-toolbar>
    </ion-footer>
  </ion-page>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router';
import { IonBackButton, IonButtons, IonContent, IonFooter, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/vue';
import BottomNav from './BottomNav.vue';

defineProps<{ title: string; back?: string }>();
// La ruta con la que se abrió: la página sigue viva cuando se abre otra encima
const section = useRoute().path;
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
  margin-inline: 0;
  min-height: 48px;
}
</style>
