<!-- Campo de contraseña con el botón de mostrar u ocultar -->
<template>
  <ion-input
    v-model="value"
    type="password"
    fill="outline"
    label-placement="stacked"
    :label="label"
    :autocomplete="isNew ? 'new-password' : 'current-password'"
    :minlength="isNew ? 8 : undefined"
    :helper-text="isNew ? 'Mínimo 8 caracteres' : undefined"
    required
  >
    <ion-input-password-toggle slot="end" />
  </ion-input>
</template>

<script setup lang="ts">
import { IonInput, IonInputPasswordToggle } from '@ionic/vue';

defineProps<{ label: string; isNew?: boolean }>();
const value = defineModel<string>({ required: true });
</script>
