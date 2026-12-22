<template>
  <!-- Un solo AuthLayout: Ionic no admite cambiar el elemento raíz de una página abierta -->
  <AuthLayout :title="sentTo ? 'Revisa tu correo' : 'Crea tu cuenta'">
    <div v-if="sentTo" class="stack">
      <p>
        Enviamos un enlace a <strong>{{ sentTo }}</strong>. Ábrelo para confirmar tu cuenta y terminar.
        Si no llega en unos minutos, mira en correo no deseado.
      </p>
      <p>¿Ya tenías una cuenta con ese correo? Entonces no llegará nada: inicia sesión.</p>
      <ion-button expand="block" router-link="/login" router-direction="back">Ir a iniciar sesión</ion-button>
    </div>

    <form v-else @submit.prevent="register">
      <JoinFields v-model:display-name="displayName" v-model:type="type"
        v-model:business-name="businessName" v-model:code="code" />
      <ion-input v-model="email" type="email" inputmode="email" autocomplete="email" fill="outline"
        label="Correo" label-placement="stacked" required />
      <PasswordInput v-model="password" label="Contraseña" is-new />
      <FormMessage :text="error" />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Creando…' : 'Crear cuenta' }}
      </ion-button>
      <ion-button fill="clear" expand="block" router-link="/login" router-direction="back">
        Ya tengo cuenta
      </ion-button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonInput } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import FormMessage from '@/components/FormMessage.vue';
import JoinFields from '@/components/JoinFields.vue';
import PasswordInput from '@/components/PasswordInput.vue';
import { useSubmit } from '@/composables/useSubmit';
import { signUp } from '@/services/auth';

const { loading, error, submit } = useSubmit();

const displayName = ref('');
const type = ref<'business' | 'code'>('business');
const businessName = ref('');
const code = ref('');
const email = ref('');
const password = ref('');
const sentTo = ref('');

async function register() {
  const address = email.value.trim();
  const signup = type.value === 'business'
    ? { type: 'business' as const, businessName: businessName.value.trim() }
    : { type: 'code' as const, code: code.value.trim() };
  if (await submit(() => signUp(address, password.value, displayName.value.trim(), signup))) {
    password.value = '';
    sentTo.value = address;
  }
}
</script>
