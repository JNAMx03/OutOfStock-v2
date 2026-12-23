<template>
  <AuthLayout title="Inicia sesión">
    <form @submit.prevent="enter">
      <FormMessage v-if="route.query.aviso === 'enlace'" kind="info"
        text="El enlace ya se usó o venció. Si ya confirmaste tu correo, entra aquí. Si no, pide uno nuevo." />
      <ion-input v-model="email" type="email" inputmode="email" autocomplete="email" fill="outline"
        label="Correo" label-placement="stacked" required />
      <PasswordInput v-model="password" label="Contraseña" />
      <FormMessage :text="error" />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Entrando…' : 'Entrar' }}
      </ion-button>
      <ion-button fill="clear" expand="block" router-link="/recuperar">Olvidé mi contraseña</ion-button>
      <ion-button fill="outline" expand="block" router-link="/registro">Crear una cuenta</ion-button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, useIonRouter } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import FormMessage from '@/components/FormMessage.vue';
import PasswordInput from '@/components/PasswordInput.vue';
import { useSubmit } from '@/composables/useSubmit';
import { useSessionStore } from '@/stores/session';

const route = useRoute();
const ionRouter = useIonRouter();
const session = useSessionStore();
const { loading, error, submit } = useSubmit();

const email = ref('');
const password = ref('');

async function enter() {
  if (await submit(() => session.signIn(email.value.trim(), password.value))) {
    password.value = '';
    ionRouter.navigate('/', 'root', 'replace');
  }
}
</script>
