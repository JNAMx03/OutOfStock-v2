<!-- Paso entre tener cuenta y pertenecer a un negocio. Si la persona ya eligió al
     registrarse, lo completa solo; si algo falla, muestra el formulario. -->
<template>
  <!-- Un solo AuthLayout: Ionic no admite cambiar el elemento raíz de una página abierta -->
  <AuthLayout :title="heading.title" :subtitle="heading.subtitle">
    <div v-if="session.status === 'unknown'" class="stack">
      <FormMessage :text="error" />
      <ion-spinner v-if="loading" aria-label="Cargando" />
      <ion-button v-else expand="block" @click="load">Reintentar</ion-button>
      <ion-button fill="clear" expand="block" @click="session.signOut()">Cerrar sesión</ion-button>
    </div>

    <form v-else @submit.prevent="join">
      <JoinFields :code-only="disabled" v-model:display-name="displayName" v-model:type="type"
        v-model:business-name="businessName" v-model:code="code" />
      <FormMessage :text="error" />
      <ion-button type="submit" expand="block" :disabled="loading">
        {{ loading ? 'Un momento…' : 'Continuar' }}
      </ion-button>
      <ion-button fill="clear" expand="block" @click="session.signOut()">Cerrar sesión</ion-button>
    </form>
  </AuthLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { IonButton, IonSpinner } from '@ionic/vue';
import AuthLayout from '@/components/AuthLayout.vue';
import FormMessage from '@/components/FormMessage.vue';
import JoinFields from '@/components/JoinFields.vue';
import { useSubmit } from '@/composables/useSubmit';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();

const disabled = computed(() => session.status === 'disabled');
const heading = computed(() => {
  if (session.status === 'unknown') return { title: 'Un momento…' };
  if (disabled.value) {
    return {
      title: 'Tu acceso está desactivado',
      subtitle: 'El dueño del negocio desactivó tu cuenta. Si vas a volver, pídele un código nuevo.',
    };
  }
  return { title: 'Ya casi está', subtitle: 'Crea tu negocio o entra a uno con un código.' };
});
const signup = session.user?.signup;
const displayName = ref(session.user?.displayName ?? '');
const type = ref<'business' | 'code'>(disabled.value ? 'code' : (signup?.type ?? 'business'));
const businessName = ref(signup?.type === 'business' ? signup.businessName : '');
const code = ref(signup?.type === 'code' && !disabled.value ? signup.code : '');

async function join() {
  // Al quedar como miembro, App.vue lo lleva al inicio
  await submit(() =>
    type.value === 'business'
      ? session.createBusiness(businessName.value.trim(), displayName.value.trim())
      : session.redeemInvitation(code.value.trim(), displayName.value.trim()),
  );
}

async function load() {
  if (session.status === 'unknown' && !(await submit(session.refreshMember))) return;
  if (session.status === 'no-business' && signup && displayName.value) await join();
}

onMounted(load);
</script>
