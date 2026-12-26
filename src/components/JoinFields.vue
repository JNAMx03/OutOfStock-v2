<!-- Elegir entre crear un negocio o entrar a uno con código (registro y bienvenida) -->
<template>
  <ion-input v-model="displayName" autocomplete="name" fill="outline" label="Tu nombre"
             label-placement="stacked" :maxlength="60" required />
  <ChoiceButtons v-if="!codeOnly" v-model="type" label="¿Qué quieres hacer?" :options="TYPES" />
  <ion-input v-if="type === 'business'" v-model="businessName" fill="outline" label="Nombre del negocio"
             label-placement="stacked" :maxlength="80" required />
  <ion-input v-else v-model="code" fill="outline" label="Código de invitación" label-placement="stacked"
             helper-text="Te lo da el dueño del negocio. Son 10 letras y números." autocapitalize="characters"
             autocomplete="off" :spellcheck="false" :maxlength="12" required />
</template>

<script setup lang="ts">
import { IonInput } from '@ionic/vue';
import { keyOutline, storefrontOutline } from 'ionicons/icons';
import ChoiceButtons from './ChoiceButtons.vue';

const TYPES = [
  { value: 'business', label: 'Crear mi negocio', icon: storefrontOutline },
  { value: 'code', label: 'Tengo un código', icon: keyOutline },
] as const;

/** codeOnly: vendedor desactivado, que solo puede volver con un código */
defineProps<{ codeOnly?: boolean }>();
const displayName = defineModel<string>('displayName', { required: true });
const type = defineModel<'business' | 'code'>('type', { required: true });
const businessName = defineModel<string>('businessName', { required: true });
const code = defineModel<string>('code', { required: true });
</script>
