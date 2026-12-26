<!-- Anotar un fiado o recibir un abono (según la ruta) -->
<template>
  <SubPage :title="isPayment ? 'Recibir abono' : 'Anotar fiado'" :back="`/clientes/${id}`">
    <ion-spinner v-if="catalog.downloading && !catalog.loaded" aria-label="Cargando" />
    <p v-if="notFound">Ese cliente no existe.</p>
    <FormMessage v-if="customer && catalog.notice" kind="info" class="note" :text="`${catalog.notice} Puedes guardar igual.`" />
    <form v-if="customer" novalidate @submit.prevent="save">
      <div class="panel">
        <p>{{ customer.name }} {{ customer.balance > 0 ? 'debe' : 'está al día' }}</p>
        <p class="figure">{{ formatMoney(Math.max(0, customer.balance)) }}</p>
      </div>
      <div class="panel fields">
        <NumberInput v-model="amount" :label="isPayment ? 'Cuánto abona' : 'Cuánto queda debiendo'" money :disabled="loading" />
        <template v-if="isPayment">
          <ion-button v-if="customer.balance > 0" fill="outline" size="small" :disabled="loading" @click="amount = customer.balance">
            Paga todo: {{ formatMoney(customer.balance) }}
          </ion-button>
          <ChoiceButtons v-model="method" label="Cómo paga" :options="PAYMENT_OPTIONS" :disabled="loading" />
        </template>
        <ion-input v-model="note" fill="outline" label="Nota (opcional)" label-placement="stacked"
                   :placeholder="isPayment ? '' : '2 sixpacks de Poker'" autocomplete="off" :maxlength="200" />
        <p v-if="amount && after >= 0">Después de esto {{ after > 0 ? 'deberá' : 'quedará' }} <strong>{{ after > 0 ? formatMoney(after) : 'al día' }}</strong>.</p>
      </div>
      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar' }}</ion-button>
    </form>
    <template v-else-if="catalog.error">
      <FormMessage :text="catalog.error" />
      <ion-button expand="block" fill="outline" @click="catalog.load()">Reintentar</ion-button>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, IonSpinner, useIonRouter } from '@ionic/vue';
import ChoiceButtons from '@/components/ChoiceButtons.vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useCustomer } from '@/composables/useCustomer';
import { useSubmit } from '@/composables/useSubmit';
import type { PaymentMethod } from '@/models/Customer';
import { errorMessage } from '@/models/errors';
import { formatMoney } from '@/models/format';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';
import { PAYMENT_OPTIONS } from '@/theme/icons';

const router = useIonRouter();
const isPayment = useRoute().name === 'NewPayment';
const session = useSessionStore();
const outbox = useOutboxStore();
const { id, catalog, customer, notFound } = useCustomer();
const { loading, error, submit } = useSubmit();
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
  const userId = session.user?.id;
  const businessId = session.member?.businessId;
  if (problem.value || !value || !customer.value || !userId || !businessId) return;
  const { name } = customer.value;
  // Se guarda en el celular y la subida sigue por detrás: no hay que esperar la señal
  const saved = await submit(() => outbox.add({
    id: entryId, userId, businessId, customerName: name, soldAt: Date.now(), error: '',
    entry: { customerId: id, amount: value, method: isPayment ? method.value : null, note: note.value },
  }));
  if (saved) {
    router.navigate(`/clientes/${id}`, 'back', 'pop');
  }
}
</script>

<style scoped>
.note {
  margin-bottom: 16px;
}
</style>
