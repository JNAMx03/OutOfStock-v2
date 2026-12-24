<!-- Contar un producto, o sacar latas dañadas o consumidas -->
<template>
  <SubPage :title="product?.name ?? 'Inventario'" :back="`/inventario/${id}`">
    <ion-spinner v-if="loading && !product" aria-label="Cargando" />
    <p v-if="notFound">Ese producto no existe.</p>

    <div v-if="product && result" class="stack">
      <h1>{{ result }}</h1>
      <ion-button expand="block" :router-link="`/inventario/${id}`" router-direction="back">Listo</ion-button>
    </div>

    <form v-else-if="product" novalidate @submit.prevent="save">
      <ion-segment v-model="type" aria-label="Qué pasó" :disabled="loading">
        <ion-segment-button value="count"><ion-label>Contar</ion-label></ion-segment-button>
        <ion-segment-button value="waste"><ion-label>Dañadas</ion-label></ion-segment-button>
        <ion-segment-button value="own_use"><ion-label>Consumo</ion-label></ion-segment-button>
      </ion-segment>
      <p>{{ HELP[type] }}</p>
      <QuantityInput v-model="units" :presentations="product.presentations" :disabled="loading" />
      <p v-if="units !== null">Total: {{ describeUnits(units, product.presentations) }}</p>
      <ion-input v-model="note" fill="outline" label="Nota (opcional)" label-placement="stacked" autocomplete="off" :maxlength="200" />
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
import { ref } from 'vue';
import { IonButton, IonInput, IonLabel, IonSegment, IonSegmentButton, IonSpinner } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import QuantityInput from '@/components/QuantityInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useProduct } from '@/composables/useProduct';
import { describeUnits } from '@/models/Product';
import { registerCount, registerLoss } from '@/services/inventory';

const HELP = {
  count: 'Cuenta todo lo que hay ahora, incluida la nevera. Si no queda nada, escribe 0.',
  waste: 'Latas rotas, golpeadas o vencidas que ya no se pueden vender.',
  own_use: 'Lo que se tomaron o regalaron sin cobrar.',
};

const { id, product, notFound, loading, error, submit, load } = useProduct();
const type = ref<keyof typeof HELP>('count');
const units = ref<number | null>(null);
const note = ref('');
const problem = ref('');
const result = ref('');
// Un solo id por formulario: tocar Guardar otra vez tras un corte no lo duplica
const movementId = crypto.randomUUID();

async function save() {
  const amount = units.value;
  const presentations = product.value?.presentations ?? [];
  problem.value = amount === null || (type.value !== 'count' && amount === 0) ? 'Escribe la cantidad.' : '';
  if (problem.value || amount === null) return;
  await submit(async () => {
    if (type.value !== 'count') {
      await registerLoss(movementId, id, type.value, amount, note.value);
      result.value = `Listo, se descontó: ${describeUnits(amount, presentations)}.`;
      return;
    }
    const difference = await registerCount(movementId, id, amount, note.value);
    result.value = difference === 0
      ? 'Todo cuadra: no hay diferencia.'
      : `Hay ${describeUnits(Math.abs(difference), presentations)} ${difference < 0 ? 'menos' : 'más'} de lo esperado. Ya quedó corregido.`;
  });
}
</script>

<style scoped>
h1,
p {
  margin: 0;
}

h1 {
  font-size: 1.4rem;
}

ion-segment-button {
  text-transform: none;
  letter-spacing: 0;
}
</style>
