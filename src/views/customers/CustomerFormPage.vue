<!-- Crear o editar un cliente -->
<template>
  <SubPage :title="isNew ? 'Nuevo cliente' : 'Editar cliente'" :back="back">
    <ion-spinner v-if="!draft && loading" aria-label="Cargando" />
    <form v-if="draft" novalidate @submit.prevent="save">
      <div class="panel fields">
        <ion-input v-model="draft.name" fill="outline" label="Nombre" label-placement="stacked" placeholder="Marta, casa 4" autocapitalize="words"
                   autocomplete="off" :maxlength="80" />
        <ion-input v-model="draft.phone" type="tel" inputmode="tel" fill="outline" label="Teléfono (opcional)"
                   label-placement="stacked" autocomplete="off" :maxlength="30" />
        <ion-input v-model="draft.note" fill="outline" label="Nota (opcional)" label-placement="stacked"
                   placeholder="Paga los viernes" autocomplete="off" :maxlength="200" />
        <ion-toggle v-if="!isNew" v-model="draft.active">Cliente activo</ion-toggle>
      </div>
      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar' }}</ion-button>
    </form>
    <template v-else-if="!loading">
      <FormMessage :text="error || 'Ese cliente no existe.'" />
      <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, IonSpinner, IonToggle, onIonViewWillEnter, useIonRouter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import type { Customer } from '@/models/Customer';
import { createCustomer, listCustomers, updateCustomer } from '@/services/customers';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const router = useIonRouter();
const { loading, error, submit } = useSubmit();
const id = useRoute().params.id;
const isNew = typeof id !== 'string';
const back = isNew ? '/clientes' : `/clientes/${id}`;
const draft = ref<Customer | null>(isNew
  ? { id: crypto.randomUUID(), name: '', phone: '', note: '', active: true }
  : null);
const problem = ref('');

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId || draft.value) return;
  const found = (await listCustomers(businessId)).find((c) => c.id === id);
  if (found) draft.value = { id: found.id, name: found.name, phone: found.phone, note: found.note, active: found.active };
});

async function save() {
  const businessId = session.member?.businessId;
  if (!businessId || !draft.value) return;
  const customer = {
    ...draft.value, name: draft.value.name.trim(), phone: draft.value.phone.trim(), note: draft.value.note.trim(),
  };
  problem.value = customer.name ? '' : 'Escribe el nombre del cliente.';
  if (problem.value) return;
  if (await submit(() => (isNew ? createCustomer(businessId, customer) : updateCustomer(customer)))) {
    router.navigate(back, 'back', 'pop');
  }
}

onIonViewWillEnter(load);
</script>
