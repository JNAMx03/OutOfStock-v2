<!-- Meter o sacar plata (según la ruta) -->
<template>
  <SubPage :title="isOut ? 'Sacar plata' : 'Meter plata'" back="/dinero">
    <form novalidate @submit.prevent="save">
      <div class="panel fields">
        <NumberInput v-model="amount" :label="isOut ? 'Cuánto sacas' : 'Cuánto metes'" money :disabled="loading" />
        <ChoiceButtons v-model="method" :label="isOut ? 'De dónde sale' : 'A dónde entra'" :options="PAYMENT_OPTIONS" :disabled="loading" />
        <ion-input v-model="note" fill="outline" label="Para qué" label-placement="stacked"
                   :placeholder="isOut ? 'Pagar el domicilio' : 'Dinero que ya tenía'" autocomplete="off" :maxlength="200" :disabled="loading" />
      </div>
      <FormMessage v-if="isOut" kind="info" text="Las compras de cerveza no se anotan aquí: se restan solas al registrar la compra." />
      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar' }}</ion-button>
    </form>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, useIonRouter } from '@ionic/vue';
import ChoiceButtons from '@/components/ChoiceButtons.vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import type { PaymentMethod } from '@/models/Customer';
import { registerMoney } from '@/services/money';
import { useSessionStore } from '@/stores/session';
import { PAYMENT_OPTIONS } from '@/theme/icons';

const session = useSessionStore();
const router = useIonRouter();
const isOut = useRoute().name === 'MoneyOut';
const { loading, error, submit } = useSubmit();
const amount = ref<number | null>(null);
const method = ref<PaymentMethod>('cash');
const note = ref('');
const problem = ref('');
const entryId = crypto.randomUUID();

async function save() {
  const businessId = session.member?.businessId;
  const value = amount.value;
  problem.value = !value ? 'Escribe la cantidad.' : !note.value.trim() ? 'Escribe para qué es.' : '';
  if (problem.value || !value || !businessId) return;
  if (await submit(() => registerMoney(entryId, businessId, isOut ? -value : value, method.value, note.value))) {
    router.navigate('/dinero', 'back', 'pop');
  }
}
</script>
