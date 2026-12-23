<!-- Elegir entre crear un negocio o entrar a uno con código (registro y bienvenida) -->
<template>
  <ion-input v-model="displayName" autocomplete="name" fill="outline" label="Tu nombre"
    label-placement="stacked" :maxlength="60" required />
  <ion-segment v-if="!codeOnly" v-model="type" aria-label="¿Qué quieres hacer?">
    <ion-segment-button value="business"><ion-label>Crear mi negocio</ion-label></ion-segment-button>
    <ion-segment-button value="code"><ion-label>Tengo un código</ion-label></ion-segment-button>
  </ion-segment>
  <ion-input v-if="type === 'business'" v-model="businessName" fill="outline" label="Nombre del negocio"
    label-placement="stacked" :maxlength="80" required />
  <ion-input v-else v-model="code" fill="outline" label="Código de invitación" label-placement="stacked"
    helper-text="Te lo da el dueño del negocio. Son 10 letras y números." autocapitalize="characters"
    autocomplete="off" :spellcheck="false" :maxlength="12" required />
</template>

<script setup lang="ts">
import { IonInput, IonLabel, IonSegment, IonSegmentButton } from '@ionic/vue';

/** codeOnly: vendedor desactivado, que solo puede volver con un código */
defineProps<{ codeOnly?: boolean }>();
const displayName = defineModel<string>('displayName', { required: true });
const type = defineModel<'business' | 'code'>('type', { required: true });
const businessName = defineModel<string>('businessName', { required: true });
const code = defineModel<string>('code', { required: true });
</script>

<style scoped>
/* Que los dos textos quepan completos en un celular */
ion-segment-button {
  --padding-start: 4px;
  --padding-end: 4px;
  text-transform: none;
  letter-spacing: 0;
}
</style>
