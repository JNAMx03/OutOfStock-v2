<!-- Agregar un vendedor: crearle la cuenta o darle un código -->
<template>
  <SubPage title="Agregar vendedor" back="/vendedores">
    <div v-if="result" class="stack">
      <ion-icon class="ok" :icon="checkmarkCircle" aria-hidden="true" />
      <h1>{{ result.type === 'account' ? `Cuenta de ${displayName} creada` : 'Código listo' }}</h1>
      <p v-if="result.type === 'account'">
        Esta es su clave temporal. <strong>Solo se muestra esta vez</strong>: pásasela ahora.
        Al entrar tendrá que cambiarla.
      </p>
      <p v-else>Sirve para una sola persona y vence en 2 días. Se escribe al crear la cuenta, en «Tengo un código».</p>
      <ShareSecret :value="result.value" :message="result.message" />
      <ion-button expand="block" fill="outline" router-link="/vendedores" router-direction="back">Listo</ion-button>
    </div>

    <form v-else @submit.prevent="save">
      <ChoiceButtons v-model="type" label="Cómo agregarlo" :options="TYPES" :disabled="loading" />

      <div v-if="type === 'account'" class="panel fields">
        <ion-input v-model="displayName" fill="outline" label="Nombre del vendedor" label-placement="stacked"
                   autocomplete="off" :maxlength="60" required />
        <ion-input v-model="email" type="email" inputmode="email" fill="outline" label="Su correo"
                   label-placement="stacked" helper-text="Con este correo iniciará sesión." autocomplete="off" required />
      </div>
      <p v-else>El vendedor crea su propia cuenta y escribe el código.</p>

      <PermissionToggles v-model="permissions" :disabled="loading" />
      <FormMessage :text="error" />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Un momento…' : type === 'account' ? 'Crear cuenta' : 'Generar código' }}
      </ion-button>
    </form>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonIcon, IonInput } from '@ionic/vue';
import { checkmarkCircle, keyOutline, personAddOutline } from 'ionicons/icons';
import ChoiceButtons from '@/components/ChoiceButtons.vue';
import FormMessage from '@/components/FormMessage.vue';
import PermissionToggles from '@/components/PermissionToggles.vue';
import ShareSecret from '@/components/ShareSecret.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { DEFAULT_PERMISSIONS } from '@/models/Permission';
import { createInvitation, createSeller } from '@/services/sellers';
import { useSessionStore } from '@/stores/session';

const TYPES = [
  { value: 'account', label: 'Crear su cuenta', icon: personAddOutline },
  { value: 'code', label: 'Darle un código', icon: keyOutline },
] as const;

const session = useSessionStore();
const { loading, error, submit } = useSubmit();

const type = ref<'account' | 'code'>('account');
const displayName = ref('');
const email = ref('');
const permissions = ref<string[]>([...DEFAULT_PERMISSIONS]);
const result = ref<{ type: 'account' | 'code'; value: string; message: string } | null>(null);

const save = () => submit(async () => {
  const business = session.member;
  if (!business) return;
  const url = window.location.origin;
  if (type.value === 'account') {
    const address = email.value.trim();
    const value = await createSeller(business.businessId, displayName.value.trim(), address, permissions.value);
    result.value = {
      type: 'account',
      value,
      message: `Tu cuenta de ${business.businessName} en OutOfStock:\n${url}/login\nCorreo: ${address}\nClave temporal: ${value}`,
    };
  } else {
    const { code: value } = await createInvitation(business.businessId, permissions.value);
    result.value = {
      type: 'code',
      value,
      message: `Entra a ${business.businessName} en OutOfStock:\n${url}/registro\nElige "Tengo un código" y escribe: ${value}`,
    };
  }
});
</script>

<style scoped>
h1,
p {
  margin: 0;
}

h1 {
  font-size: 1.4rem;
  text-align: center;
}

.ok {
  align-self: center;
  color: var(--ion-color-success);
  font-size: 4rem;
}
</style>
