<!-- Registrar lo que se compró al proveedor: se llenan solo los productos que llegaron -->
<template>
  <SubPage title="Registrar compra" back="/mas">
    <ion-spinner v-if="loading && !products.length" aria-label="Cargando" />
    <form v-if="products.length" id="compra" novalidate @submit.prevent="save">
      <p>Toca cada cerveza que llegó y escribe cuánta y cuánto pagaste.</p>
      <div v-for="p in products" :key="p.id" class="panel" :class="{ chosen: line(p.id).units || line(p.id).total }">
        <button type="button" :aria-expanded="opened.has(p.id)" @click="toggle(p.id)">
          <IconTile :icon="beerOutline" />
          <span class="what">
            <strong>{{ p.name }}</strong>
            <span v-if="summary(p)">{{ summary(p) }}</span>
          </span>
          <ion-icon :icon="opened.has(p.id) ? chevronUpOutline : chevronDownOutline" aria-hidden="true" />
        </button>
        <!-- v-show: al cerrarla no se pierde lo escrito -->
        <div v-show="opened.has(p.id)" class="fields">
          <QuantityInput v-model="line(p.id).units" :presentations="purchasable(p)" :disabled="loading" />
          <NumberInput v-model="line(p.id).total" label="Total pagado" money :disabled="loading" />
          <p v-if="unitCost(p)">{{ unitCost(p) }}</p>
        </div>
      </div>
      <div class="panel">
        <ion-input v-model="supplier" fill="outline" label="Proveedor (opcional)" label-placement="stacked" autocomplete="off" :maxlength="80" />
      </div>
      <ion-button expand="block" fill="clear" router-link="/compras">Ver compras anteriores</ion-button>
    </form>
    <template v-else-if="!loading">
      <FormMessage :text="error || 'Primero crea un producto en el inventario.'" />
      <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
    </template>

    <template v-if="products.length" #footer>
      <FormMessage :text="problem || error" />
      <div class="pay">
        <span aria-live="polite"><strong>{{ formatMoney(total) }}</strong><br>Sale del efectivo</span>
        <ion-button type="submit" form="compra" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar compra' }}</ion-button>
      </div>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { IonButton, IonIcon, IonInput, IonSpinner, onIonViewWillEnter, useIonRouter } from '@ionic/vue';
import { beerOutline, chevronDownOutline, chevronUpOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import NumberInput from '@/components/NumberInput.vue';
import QuantityInput from '@/components/QuantityInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { formatMoney } from '@/models/format';
import { describeUnits, mainPresentation, type StockedProduct } from '@/models/Product';
import { listProducts, registerPurchase } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';

interface Line { units: number | null; total: number | null }

const session = useSessionStore();
const router = useIonRouter();
const { loading, error, submit } = useSubmit();
const products = ref<StockedProduct[]>([]);
const lines = reactive<Record<string, Line>>({});
const opened = reactive(new Set<string>());
const supplier = ref('');
const problem = ref('');
const purchaseId = crypto.randomUUID();

const total = computed(() => Object.values(lines).reduce((sum, l) => sum + (l.total ?? 0), 0));
const line = (productId: string): Line => lines[productId] ?? { units: null, total: null };

function purchasable(p: StockedProduct) {
  const list = p.presentations.filter((x) => x.forPurchase);
  return list.length ? list : p.presentations;
}

function toggle(productId: string) {
  if (!opened.delete(productId)) opened.add(productId);
}

/** Lo escrito, para verlo con la tarjeta cerrada */
function summary(p: StockedProduct): string {
  const { units, total: paid } = line(p.id);
  return [units && describeUnits(units, purchasable(p)), paid && formatMoney(paid)].filter(Boolean).join(' · ');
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
  if (list.length === 1 && list[0]) opened.add(list[0].id);
});

async function save() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  const filled = products.value.filter((p) => line(p.id).units || line(p.id).total);
  const incomplete = filled.find((p) => !line(p.id).units || !line(p.id).total);
  problem.value = !filled.length ? 'Escribe qué llegó.'
    : incomplete ? `Falta la cantidad o lo pagado de ${incomplete.name}.` : '';
  if (incomplete) opened.add(incomplete.id);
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
.panel > button {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: start;
}

.panel .fields {
  margin-top: 16px;
}

.chosen {
  border-color: var(--ion-color-primary);
  box-shadow: inset 0 0 0 1px var(--ion-color-primary);
}

.what {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.what > span {
  color: var(--app-muted);
}

p {
  margin: 0;
}

.pay {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.pay strong {
  font-size: 1.5rem;
}
</style>
