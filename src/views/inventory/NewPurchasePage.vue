<!-- Registrar lo que se compró al proveedor: se llenan solo los productos que llegaron -->
<template>
  <SubPage title="Registrar compra" back="/mas">
    <ion-spinner v-if="loading && !products.length" aria-label="Cargando" />
    <form v-if="products.length" novalidate @submit.prevent="save">
      <p>Llena solo lo que llegó y deja lo demás vacío.</p>
      <fieldset v-for="p in products" :key="p.id">
        <legend>{{ p.name }}</legend>
        <QuantityInput v-model="line(p.id).units" :presentations="purchasable(p)" :disabled="loading" />
        <NumberInput v-model="line(p.id).total" label="Total pagado" money :disabled="loading" />
        <p v-if="unitCost(p)">{{ unitCost(p) }}</p>
      </fieldset>
      <ion-input v-model="supplier" fill="outline" label="Proveedor (opcional)" label-placement="stacked" autocomplete="off" :maxlength="80" />
      <p v-if="total > 0"><strong>Total de la compra: {{ formatMoney(total) }}</strong> (se resta del efectivo)</p>
      <FormMessage :text="problem || error" />
      <ion-button type="submit" expand="block" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar compra' }}</ion-button>
      <ion-button expand="block" fill="clear" router-link="/compras">Ver compras anteriores</ion-button>
    </form>
    <template v-else-if="!loading">
      <FormMessage :text="error || 'Primero crea un producto en el inventario.'" />
      <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { IonButton, IonInput, IonSpinner, onIonViewWillEnter, useIonRouter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import QuantityInput from '@/components/QuantityInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { formatMoney } from '@/models/format';
import { mainPresentation, type StockedProduct } from '@/models/Product';
import { listProducts, registerPurchase } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';

interface Line { units: number | null; total: number | null }

const session = useSessionStore();
const router = useIonRouter();
const { loading, error, submit } = useSubmit();
const products = ref<StockedProduct[]>([]);
const lines = reactive<Record<string, Line>>({});
const supplier = ref('');
const problem = ref('');
const purchaseId = crypto.randomUUID();

const total = computed(() => Object.values(lines).reduce((sum, l) => sum + (l.total ?? 0), 0));
const line = (productId: string): Line => lines[productId] ?? { units: null, total: null };

function purchasable(p: StockedProduct) {
  const list = p.presentations.filter((x) => x.forPurchase);
  return list.length ? list : p.presentations;
}

/** Para detectar un error de digitación antes de guardar */
function unitCost(p: StockedProduct): string {
  const { units, total: paid } = line(p.id);
  if (!units || !paid) return '';
  const main = mainPresentation(p) ?? { name: 'Unidad', units: 1 };
  return `Cada ${main.name.toLowerCase()} te sale a ${formatMoney(Math.round((paid / units) * main.units))}.`;
}

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId || products.value.length) return;
  const list = (await listProducts(businessId)).filter((p) => p.active);
  for (const p of list) lines[p.id] ??= { units: null, total: null };
  products.value = list;
});

async function save() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  const filled = products.value.filter((p) => line(p.id).units || line(p.id).total);
  const incomplete = filled.find((p) => !line(p.id).units || !line(p.id).total);
  problem.value = !filled.length ? 'Escribe qué llegó.'
    : incomplete ? `Falta la cantidad o lo pagado de ${incomplete.name}.` : '';
  if (problem.value) return;
  const items = filled.map((p) => ({ productId: p.id, units: line(p.id).units ?? 0, total: line(p.id).total ?? 0 }));
  if (await submit(() => registerPurchase(purchaseId, businessId, supplier.value, items))) {
    // Al inventario, para ver cómo quedó
    router.navigate('/inventario', 'forward', 'replace');
  }
}

onIonViewWillEnter(load);
</script>

<style scoped>
fieldset {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  margin: 0;
  padding: 12px;
  border: 1px solid var(--ion-color-medium);
  border-radius: 8px;
}

legend {
  padding: 0 6px;
  font-weight: 700;
}

p {
  margin: 0;
}
</style>
