<template>
  <AuthLayout title="Pon una contraseña nueva" :subtitle="subtitle">
    <form @submit.prevent="save">
      <PasswordInput v-model="password" label="Contraseña nueva" is-new />
      <FormMessage :text="error" />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Guardando…' : 'Guardar y entrar' }}
      </ion-button>
      <ion-button v-if="!session.user?.mustChangePassword" expand="block" fill="clear" router-link="/" router-direction="root">Ahora no</ion-button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { IonButton, useIonRouter } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import FormMessage from '@/components/FormMessage.vue';
import PasswordInput from '@/components/PasswordInput.vue';
import { useSubmit } from '@/composables/useSubmit';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const ionRouter = useIonRouter();
const { loading, error, submit } = useSubmit();
const password = ref('');
const subtitle = computed(() => session.user?.mustChangePassword
  ? 'Entraste con una clave temporal. Pon una que solo sepas tú.'
  : session.user?.email);

async function save() {
  if (await submit(() => session.changePassword(password.value))) {
    password.value = '';
    ionRouter.navigate('/', 'root', 'replace');
  }
}
</script>
