<template>
  <AuthLayout title="Pon una contraseña nueva" :subtitle="session.user?.email">
    <form @submit.prevent="save">
      <PasswordInput v-model="password" label="Contraseña nueva" is-new />
      <FormMessage :text="error" />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Guardando…' : 'Guardar y entrar' }}
      </ion-button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, useIonRouter } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import FormMessage from '@/components/FormMessage.vue';
import PasswordInput from '@/components/PasswordInput.vue';
import { useSubmit } from '@/composables/useSubmit';
import { changePassword } from '@/services/auth';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const ionRouter = useIonRouter();
const { loading, error, submit } = useSubmit();
const password = ref('');

async function save() {
  if (await submit(() => changePassword(password.value))) {
    password.value = '';
    ionRouter.navigate('/', 'root', 'replace');
  }
}
</script>
