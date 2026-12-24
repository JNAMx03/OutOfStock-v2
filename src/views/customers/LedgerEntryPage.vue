<!-- Anotar un fiado o recibir un abono (según la ruta) -->
<template>
  <SubPage :title="isPayment ? 'Recibir abono' : 'Anotar fiado'" :back="`/clientes/${id}`">
    <ion-spinner v-if="loading && !customer" aria-label="Cargando" />
    <p v-if="notFound">Ese cliente no existe.</p>
    <form v-if="customer" novalidate @submit.prevent="save">
      <p>{{ customer.name }} {{ customer.balance > 0 ? `debe ${formatMoney(customer.balance)}` : 'está al día' }}.</p>
      <NumberInput v-model="amount" :label="isPayment ? 'Cuánto abona' : 'Cuánto queda debiendo'" money :disabled="loading" />
      <template v-if="isPayment">
        <ion-button fill="clear" size="small" :disabled="loading" @click="amount = customer.balance">Paga todo</ion-button>
        <ion-segment v-model="method" aria-label="Cómo paga" :disabled="loading">
          <ion-segment-button v-for="(label, key) in METHODS" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
        </ion-segment>
      </template>
      <ion-input v-model="note" fill="outline" label="Nota (opcional)" label-placement="stacked"
        :placeholder="isPayment ? '' : '2 sixpacks de Poker'" autocomplete="off" :maxlength="200" />
      <p v-if="amount">Después de esto {{ after > 0 ? `deberá ${formatMoney(after)}` : 'quedará al día' }}.</p>
      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar' }}</ion-button>
    </form>
    <template v-else-if="error">
      <FormMessage :text="error" />
      <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, IonLabel, IonSegment, IonSegmentButton, IonSpinner, useIonRouter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useCustomer } from '@/composables/useCustomer';
import { METHODS, type PaymentMethod } from '@/models/Customer';
import { errorMessage } from '@/models/errors';
import { formatMoney } from '@/models/format';
import { registerEntry } from '@/services/customers';

const router = useIonRouter();
const isPayment = useRoute().name === 'NewPayment';
const { id, customer, notFound, loading, error, submit, load } = useCustomer();
const amount = ref<number | null>(null);
const method = ref<PaymentMethod>('cash');
const note = ref('');
const problem = ref('');
const entryId = crypto.randomUUID();

const after = computed(() => (customer.value?.balance ?? 0) + (amount.value ?? 0) * (isPayment ? -1 : 1));

async function save() {
  const value = amount.value;
  problem.value = !value ? 'Escribe la cantidad.'
    : after.value < 0 ? errorMessage({ message: 'abono_mayor' }) : '';
  if (problem.value || !value) return;
  if (await submit(() => registerEntry(entryId, id, value, isPayment ? method.value : null, note.value))) {
    router.navigate(`/clientes/${id}`, 'back', 'pop');
  }
}
</script>

<style scoped>
p {
  margin: 0;
}

ion-segment-button {
  text-transform: none;
  letter-spacing: 0;
}
</style>
