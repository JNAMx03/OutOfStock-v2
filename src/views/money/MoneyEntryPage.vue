<!-- Meter o sacar plata (según la ruta) -->
<template>
  <SubPage :title="isOut ? 'Sacar plata' : 'Meter plata'" back="/dinero">
    <form novalidate @submit.prevent="save">
      <NumberInput v-model="amount" :label="isOut ? 'Cuánto sacas' : 'Cuánto metes'" money :disabled="loading" />
      <ion-segment v-model="method" :aria-label="isOut ? 'De dónde sale' : 'A dónde entra'" :disabled="loading">
        <ion-segment-button v-for="(label, key) in METHODS" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
      </ion-segment>
      <ion-input v-model="note" fill="outline" label="Para qué" label-placement="stacked"
        :placeholder="isOut ? 'Pagar el domicilio' : 'Dinero que ya tenía'" autocomplete="off" :maxlength="200" :disabled="loading" />
      <p v-if="isOut">Las compras de cerveza no se anotan aquí: se restan solas al registrar la compra.</p>
      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar' }}</ion-button>
    </form>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonInput, IonLabel, IonSegment, IonSegmentButton, useIonRouter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { METHODS, type PaymentMethod } from '@/models/Customer';
import { registerMoney } from '@/services/money';
import { useSessionStore } from '@/stores/session';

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

<style scoped>
p {
  margin: 0;
}

ion-segment-button {
  text-transform: none;
  letter-spacing: 0;
}
</style>
