<!-- Vender: qué se lleva, quién compra y cómo paga -->
<template>
  <SubPage title="Vender">
    <div v-if="done" class="stack">
      <h1>Venta guardada</h1>
      <p>{{ done.customer }} · {{ formatMoney(done.total) }} · {{ SALE_METHODS[done.method] }}</p>
      <p v-if="done.change > 0" class="big">Vueltas: {{ formatMoney(done.change) }}</p>
      <p v-if="done.method === 'credit'">Queda debiendo {{ formatMoney(done.owes) }} de esta venta.</p>
      <PendingSales />
      <ion-button expand="block" @click="restart">Nueva venta</ion-button>
      <ion-button expand="block" fill="clear" router-link="/ventas">Ver ventas</ion-button>
    </div>

    <template v-else>
      <ion-spinner v-if="downloading && !loaded" aria-label="Cargando" />
      <template v-if="!loaded && !downloading">
        <FormMessage :text="loadError" />
        <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
      </template>
      <FormMessage v-if="loaded && loadError" kind="info" class="note"
        :text="`Sin conexión: puedes vender igual. Precios y existencias de ${formatDateTime(new Date(catalog?.savedAt ?? 0).toISOString())}.`" />
      <FormMessage v-if="loaded && !rows.length" kind="info" text="No hay productos con precio. Créalos en Inventario." />

      <form v-if="rows.length" id="venta" novalidate @submit.prevent="save">
        <section>
          <h2>¿Qué se lleva?</h2>
          <ul>
            <li v-for="r in rows" :key="r.id" :class="{ chosen: quantities[r.id] }">
              <IconTile :icon="beerOutline" />
              <div class="what">
                <strong>{{ r.product.name }}</strong>
                <span>{{ r.name }} · {{ formatMoney(r.price ?? 0) }}</span>
                <span v-if="canSeeStock" :class="{ short: isShort(r.product) }">
                  {{ stockText(r.product) }}
                </span>
              </div>
              <ion-button fill="outline" :disabled="loading || !quantities[r.id]" :aria-label="`Quitar ${r.name} de ${r.product.name}`"
                @click="add(r.id, -1)">
                <ion-icon slot="icon-only" :icon="removeOutline" aria-hidden="true" />
              </ion-button>
              <output :aria-label="`${r.name} de ${r.product.name}`">{{ quantities[r.id] ?? 0 }}</output>
              <ion-button :disabled="loading" :aria-label="`Agregar ${r.name} de ${r.product.name}`" @click="add(r.id, 1)">
                <ion-icon slot="icon-only" :icon="addOutline" aria-hidden="true" />
              </ion-button>
            </li>
          </ul>
        </section>

        <section>
          <h2>¿Quién compra?</h2>
          <CustomerPicker v-model:picked="picked" v-model:name="newName" :customers="customers" :disabled="loading" />
        </section>

        <section>
          <h2>¿Cómo paga?</h2>
          <div class="methods" role="group" aria-label="Cómo paga">
            <button v-for="m in methods" :key="m.key" type="button" :aria-pressed="method === m.key" :disabled="loading" @click="method = m.key">
              <ion-icon :icon="m.icon" aria-hidden="true" />
              {{ SALE_METHODS[m.key] }}
            </button>
          </div>
          <NumberInput v-if="method === 'cash'" v-model="received" label="¿Con cuánto paga? (opcional)" money :disabled="loading" />
          <p v-if="method === 'cash' && change > 0" class="big">Vueltas: {{ formatMoney(change) }}</p>
          <template v-if="method === 'credit'">
            <NumberInput v-model="paid" label="¿Abona algo ahora? (opcional)" money :disabled="loading" />
            <ion-segment v-if="paid" v-model="paidMethod" aria-label="Cómo abona" :disabled="loading">
              <ion-segment-button v-for="(label, key) in METHODS" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
            </ion-segment>
          </template>
          <template v-if="session.member?.role === 'owner'">
            <NumberInput v-if="showDiscount" v-model="discount" label="Rebaja" money :disabled="loading" />
            <ion-button v-else fill="clear" size="small" :disabled="loading" @click="showDiscount = true">Hacer una rebaja</ion-button>
          </template>
        </section>
      </form>
      <ion-button v-if="draft.started" expand="block" fill="clear" color="danger" :disabled="loading" @click="draft.reset()">Vaciar esta venta</ion-button>
      <ion-button v-if="loaded" expand="block" fill="clear" router-link="/ventas">Ver ventas</ion-button>
    </template>

    <template v-if="!done && rows.length" #footer>
      <FormMessage :text="problem || error" />
      <div class="pay">
        <span class="big" aria-live="polite">{{ formatMoney(total) }}</span>
        <ion-button type="submit" form="venta" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar venta' }}</ion-button>
      </div>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { IonButton, IonIcon, IonLabel, IonSegment, IonSegmentButton, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { addOutline, beerOutline, bookOutline, cashOutline, phonePortraitOutline, removeOutline } from 'ionicons/icons';
import CustomerPicker from '@/components/CustomerPicker.vue';
import IconTile from '@/components/IconTile.vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import PendingSales from '@/components/PendingSales.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { readCatalog, writeCatalog, type Catalog } from '@/db/database';
import { findByName, METHODS } from '@/models/Customer';
import { errorMessage } from '@/models/errors';
import { formatDateTime, formatMoney } from '@/models/format';
import { withPendingCustomers, withPendingStock } from '@/models/PendingSale';
import { describeStock, type StockedProduct } from '@/models/Product';
import { SALE_METHODS, subtotal, toLines, unitsOf, validateSale, type SaleDraft, type SaleMethod } from '@/models/Sale';
import { listCustomers } from '@/services/customers';
import { listProducts } from '@/services/inventory';
import { useOutboxStore } from '@/stores/outbox';
import { useSaleDraftStore } from '@/stores/saleDraft';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const { loading, error, submit } = useSubmit();
/** Lo último descargado; sin internet, la copia del celular */
const catalog = ref<Catalog | null>(null);
const downloading = ref(false);
const loadError = ref('');
const loaded = computed(() => catalog.value !== null);
const products = computed(() => withPendingStock(catalog.value?.products ?? [], outbox.sales).filter((p) => p.active));
const customers = computed(() => withPendingCustomers(catalog.value?.customers ?? [], outbox.sales));
const problem = ref('');
const done = ref<{ customer: string; total: number; method: SaleMethod; change: number; owes: number } | null>(null);

const draft = useSaleDraftStore();
const { saleId, newCustomerId, quantities, picked, newName, method, received, paid, paidMethod, discount, showDiscount } = storeToRefs(draft);

const methods = computed(() => [
  { key: 'cash' as const, icon: cashOutline },
  { key: 'transfer' as const, icon: phonePortraitOutline },
  { key: 'credit' as const, icon: bookOutline },
].filter((m) => m.key !== 'credit' || session.can('sales.credit')));

const rows = computed(() => products.value.flatMap((product) =>
  [...product.presentations].reverse().filter((p) => p.forSale).map((p) => ({ ...p, product }))));
const lines = computed(() => toLines(products.value, quantities.value));
const total = computed(() => subtotal(lines.value) - (discount.value ?? 0));
const change = computed(() => (method.value === 'cash' && received.value !== null ? received.value - total.value : 0));
const canSeeStock = computed(() =>
  session.can('stock.view') || session.can('stock.adjust') || session.can('purchases.create'));
const isShort = (p: StockedProduct) => unitsOf(lines.value, p.id) > p.units;

/** Avisa si no alcanza, pero deja vender: puede faltar registrar una compra */
function stockText(p: StockedProduct): string {
  if (p.units <= 0) return isShort(p) ? 'La app dice que no queda' : 'Agotado';
  return `${isShort(p) ? 'La app dice que solo hay' : 'Hay'} ${describeStock(p, p.units)}`;
}

// El aviso deja de valer en cuanto se corrige algo
watch([lines, picked, newName, method, received, paid, discount], () => { problem.value = ''; });

function add(id: string, amount: number) {
  quantities.value[id] = Math.max(0, (quantities.value[id] ?? 0) + amount);
}

let lastDownload = 0;

/** Muestra enseguida la copia del celular y por detrás trae lo nuevo */
async function load() {
  const userId = session.user?.id;
  const businessId = session.member?.businessId;
  if (!userId || !businessId) return;
  const download = ++lastDownload;
  downloading.value = true;
  try {
    catalog.value ??= await readCatalog(userId).catch(() => undefined) ?? null;
    // Sin señal ni se intenta: así el aviso sale de una vez
    if (!navigator.onLine) throw new TypeError('Failed to fetch');
    const [allProducts, allCustomers] = await Promise.all([listProducts(businessId), listCustomers(businessId)]);
    if (download !== lastDownload || session.user?.id !== userId) return;
    // Los costos no hacen falta para vender: no se dejan en el celular
    catalog.value = {
      products: allProducts.map((p) => ({ ...p, averageCost: null })), customers: allCustomers, savedAt: Date.now(),
    };
    loadError.value = '';
    await writeCatalog(userId, catalog.value).catch((e: unknown) => console.warn('No se guardó la copia', e));
  } catch (e) {
    console.warn(e);
    if (download === lastDownload) loadError.value = errorMessage(e);
  } finally {
    if (download === lastDownload) downloading.value = false;
  }
}

async function save() {
  const userId = session.user?.id;
  const businessId = session.member?.businessId;
  if (!userId || !businessId) return;
  const customerName = picked.value?.name ?? newName.value.trim();
  const customerId = picked.value?.id ?? (customerName ? newCustomerId.value : '');
  const sale: SaleDraft = {
    id: saleId.value,
    customerId,
    // También si se creó en otra venta que aún no sube: cualquiera de las dos lo crea
    newCustomerName: catalog.value?.customers.some((c) => c.id === customerId) ? '' : customerName,
    method: method.value,
    lines: lines.value,
    discount: discount.value ?? 0,
    paid: method.value === 'credit' ? paid.value ?? 0 : 0,
    paidMethod: paidMethod.value,
  };
  const repeated = picked.value ? undefined : findByName(customers.value, customerName);
  problem.value = validateSale(sale, received.value)
    || (repeated ? `Ya tienes un cliente llamado ${repeated.name}. Escógelo de la lista o, si es otra persona, agrégale algo para distinguirla.` : '');
  if (problem.value) return;

  const result = {
    customer: customerName, total: total.value, method: method.value, change: change.value, owes: total.value - sale.paid,
  };
  // Se guarda en el celular y la subida sigue por detrás: no hay que esperar la señal
  const saved = await submit(() => outbox.add({ id: sale.id, userId, businessId, customerName, sale, soldAt: Date.now(), error: '' }));
  if (!saved) return;
  done.value = result;
  draft.reset();
}

function restart() {
  problem.value = '';
  done.value = null;
  void load();
}

// Al subir ventas o volver la conexión, traer las existencias al día
watch(() => outbox.sales.length, (now, before) => { if (now < before) void load(); });

window.addEventListener('online', load);
onUnmounted(() => window.removeEventListener('online', load));

onIonViewWillEnter(load);
</script>

<style scoped>
.note {
  margin-bottom: 16px;
}

section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

h1,
h2,
p {
  margin: 0;
}

h1 {
  font-size: 1.4rem;
}

h2 {
  font-size: 1.1rem;
  font-weight: 700;
}

ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
  background: var(--ion-item-background);
}

li > span {
  margin: 0;
}

li.chosen,
.methods [aria-pressed='true'] {
  border-color: var(--ion-color-primary);
  box-shadow: inset 0 0 0 1px var(--ion-color-primary);
}

.methods {
  display: grid;
  gap: 8px;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
}

.methods button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 2px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
  background: var(--ion-item-background);
  color: inherit;
  font: inherit;
  font-size: 0.85rem;
}

.methods ion-icon {
  color: var(--ion-color-primary);
  font-size: 1.6rem;
}

.what {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.short {
  color: var(--ion-color-warning-shade);
}

output {
  min-width: 2ch;
  font-size: 1.2rem;
  font-weight: 700;
  text-align: center;
}

.big {
  font-size: 1.5rem;
  font-weight: 700;
}

.pay {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

ion-segment-button {
  --padding-start: 4px;
  --padding-end: 4px;
  min-width: 0;
  text-transform: none;
  letter-spacing: 0;
}
</style>
