<template>
  <AuthLayout title="Recupera tu contraseña" subtitle="Te enviaremos un enlace para poner una nueva.">
    <form @submit.prevent="send">
      <ion-input v-model="email" type="email" inputmode="email" autocomplete="email" fill="outline"
        label="Correo" label-placement="stacked" required />
      <FormMessage :text="error" />
      <FormMessage v-if="sent" kind="info"
        text="Si hay una cuenta con ese correo, el enlace llegará en unos minutos. Mira también en correo no deseado." />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Enviando…' : 'Enviar enlace' }}
      </ion-button>
      <ion-button fill="clear" expand="block" router-link="/login" router-direction="back">Volver</ion-button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonInput } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import FormMessage from '@/components/FormMessage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { sendPasswordReset } from '@/services/auth';

const { loading, error, submit } = useSubmit();
const email = ref('');
const sent = ref(false);

async function send() {
  sent.value = false;
  sent.value = await submit(() => sendPasswordReset(email.value.trim()));
}
</script>
