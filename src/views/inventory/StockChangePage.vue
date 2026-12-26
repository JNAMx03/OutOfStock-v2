<!-- Corregir la cantidad que hay, o sacar latas dañadas o consumidas (según la ruta) -->
<template>
  <SubPage :title="product?.name ?? 'Inventario'" :back="`/inventario/${id}`">
    <ion-spinner v-if="loading && !product" aria-label="Cargando" />
    <p v-if="notFound">Ese producto no existe.</p>

    <div v-if="product && result" class="stack">
      <ion-icon class="ok" :icon="checkmarkCircle" aria-hidden="true" />
      <h1>{{ result }}</h1>
      <ion-button expand="block" :router-link="`/inventario/${id}`" router-direction="back">Listo</ion-button>
    </div>

    <form v-else-if="product" novalidate @submit.prevent="save">
      <ChoiceButtons v-if="!isCount" v-model="type" label="Qué pasó" :options="LOSSES" :disabled="loading" />
      <div v-else class="panel">
        <p>La app dice que hay</p>
        <p class="figure">{{ describeStock(product, product.units) }}</p>
      </div>
      <div class="panel fields">
        <p>{{ HELP[type] }}</p>
        <QuantityInput v-model="units" :presentations="stockPresentations(product)" :disabled="loading" />
        <ion-input v-if="!isCount" v-model="note" fill="outline" label="Nota (opcional)" label-placement="stacked" autocomplete="off" :maxlength="200" />
      </div>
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
import { useRoute } from 'vue-router';
import { IonButton, IonIcon, IonInput, IonSpinner } from '@ionic/vue';
import { beerOutline, checkmarkCircle, trashBinOutline } from 'ionicons/icons';
import ChoiceButtons from '@/components/ChoiceButtons.vue';
import FormMessage from '@/components/FormMessage.vue';
import QuantityInput from '@/components/QuantityInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useProduct } from '@/composables/useProduct';
import { describeStock, stockPresentations } from '@/models/Product';
import { registerCount, registerLoss } from '@/services/inventory';

const HELP = {
  count: '¿Cuántos hay de verdad? Cuenta también la nevera. Si no queda nada, escribe 0.',
  waste: 'Latas rotas, golpeadas o vencidas que ya no se pueden vender.',
  own_use: 'Lo que se tomaron o regalaron sin cobrar.',
};
const LOSSES: { value: keyof typeof HELP; label: string; icon: string }[] = [
  { value: 'waste', label: 'Dañadas', icon: trashBinOutline },
  { value: 'own_use', label: 'Consumo', icon: beerOutline },
];

const { id, product, notFound, loading, error, submit, load } = useProduct();
const isCount = useRoute().name === 'StockCount';
const type = ref<keyof typeof HELP>(isCount ? 'count' : 'waste');
const units = ref<number | null>(null);
const note = ref('');
const problem = ref('');
const result = ref('');
// Un solo id por formulario: tocar Guardar otra vez tras un corte no lo duplica
const movementId = crypto.randomUUID();

async function save() {
  const amount = units.value;
  const current = product.value;
  problem.value = amount === null || (type.value !== 'count' && amount === 0) ? 'Escribe la cantidad.' : '';
  if (problem.value || amount === null || !current) return;
  await submit(async () => {
    if (type.value !== 'count') {
      await registerLoss(movementId, id, type.value, amount, note.value);
      result.value = `Listo, se descontó: ${describeStock(current, amount)}.`;
      return;
    }
    const difference = await registerCount(movementId, id, amount, note.value);
    result.value = difference === 0
      ? 'Todo cuadra: no hay diferencia.'
      : `Listo. Había ${describeStock(current, Math.abs(difference))} ${difference < 0 ? 'menos' : 'más'} de lo que decía la app.`;
  });
}
</script>

<style scoped>
h1 {
  margin: 0;
  font-size: 1.4rem;
  text-align: center;
}

.panel .figure {
  font-size: 1.7rem;
}

.ok {
  align-self: center;
  color: var(--ion-color-success);
  font-size: 4rem;
}
</style>
