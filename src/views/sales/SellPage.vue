<!-- Vender: qué se lleva, quién compra y cómo paga -->
<template>
  <SubPage title="Vender">
    <div v-if="done" class="stack">
      <ion-icon class="ok" :icon="checkmarkCircle" aria-hidden="true" />
      <h1>Venta guardada</h1>
      <p>{{ done.customer }} · {{ formatMoney(done.total) }} · {{ SALE_METHODS[done.method] }}</p>
      <p v-if="done.change > 0" class="big">Vueltas: {{ formatMoney(done.change) }}</p>
      <p v-if="done.method === 'credit'">Queda debiendo {{ formatMoney(done.owes) }} de esta venta.</p>
      <PendingUploads />
      <ion-button expand="block" @click="restart">Nueva venta</ion-button>
      <ion-button expand="block" fill="clear" router-link="/ventas">Ver ventas</ion-button>
    </div>

    <template v-else>
      <ion-spinner v-if="catalog.downloading && !catalog.loaded" aria-label="Cargando" />
      <template v-if="!catalog.loaded && !catalog.downloading">
        <FormMessage :text="catalog.error" />
        <ion-button expand="block" fill="outline" @click="catalog.load()">Reintentar</ion-button>
      </template>
      <FormMessage v-if="catalog.notice" kind="info" class="note" :text="`${catalog.notice} Puedes vender igual.`" />
      <FormMessage v-if="catalog.loaded && !rows.length" kind="info" text="No hay productos con precio. Créalos en Inventario." />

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
          <CustomerPicker v-model:picked="picked" v-model:name="newName" :customers="catalog.customers" :disabled="loading" />
        </section>

        <section>
          <h2>¿Cómo paga?</h2>
          <ChoiceButtons v-model="method" label="Cómo paga" :options="methods" :disabled="loading" />
          <NumberInput v-if="method === 'cash'" v-model="received" label="¿Con cuánto paga? (opcional)" money :disabled="loading" />
          <p v-if="method === 'cash' && change > 0" class="big">Vueltas: {{ formatMoney(change) }}</p>
          <template v-if="method === 'credit'">
            <NumberInput v-model="paid" label="¿Abona algo ahora? (opcional)" money :disabled="loading" />
            <ChoiceButtons v-if="paid" v-model="paidMethod" label="Cómo abona" :options="PAYMENT_OPTIONS" :disabled="loading" />
          </template>
          <template v-if="session.member?.role === 'owner'">
            <NumberInput v-if="showDiscount" v-model="discount" label="Rebaja" money :disabled="loading" />
            <ion-button v-else fill="clear" size="small" :disabled="loading" @click="showDiscount = true">Hacer una rebaja</ion-button>
          </template>
        </section>
      </form>
      <ion-button v-if="draft.started" expand="block" fill="clear" color="danger" :disabled="loading" @click="draft.reset()">Vaciar esta venta</ion-button>
      <ion-button v-if="catalog.loaded" expand="block" fill="clear" router-link="/ventas">Ver ventas</ion-button>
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
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { IonButton, IonIcon, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { addOutline, beerOutline, checkmarkCircle, removeOutline } from 'ionicons/icons';
import ChoiceButtons from '@/components/ChoiceButtons.vue';
import CustomerPicker from '@/components/CustomerPicker.vue';
import IconTile from '@/components/IconTile.vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import PendingUploads from '@/components/PendingUploads.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { findByName } from '@/models/Customer';
import { formatMoney } from '@/models/format';
import { describeStock, type StockedProduct } from '@/models/Product';
import { SALE_METHODS, subtotal, toLines, unitsOf, validateSale, type SaleDraft, type SaleMethod } from '@/models/Sale';
import { useCatalogStore } from '@/stores/catalog';
import { useOutboxStore } from '@/stores/outbox';
import { useSaleDraftStore } from '@/stores/saleDraft';
import { useSessionStore } from '@/stores/session';
import { methodOptions, PAYMENT_OPTIONS } from '@/theme/icons';

const session = useSessionStore();
const outbox = useOutboxStore();
const { loading, error, submit } = useSubmit();
const catalog = useCatalogStore();
const products = computed(() => catalog.products.filter((p) => p.active));
const problem = ref('');
const done = ref<{ customer: string; total: number; method: SaleMethod; change: number; owes: number } | null>(null);

const draft = useSaleDraftStore();
const { saleId, newCustomerId, quantities, picked, newName, method, received, paid, paidMethod, discount, showDiscount } = storeToRefs(draft);

const methods = computed(() => methodOptions(session.can('sales.credit') ? ['cash', 'transfer', 'credit'] : ['cash', 'transfer']));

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
    newCustomerName: catalog.isUploaded(customerId) ? '' : customerName,
    method: method.value,
    lines: lines.value,
    discount: discount.value ?? 0,
    paid: method.value === 'credit' ? paid.value ?? 0 : 0,
    paidMethod: paidMethod.value,
  };
  const repeated = picked.value ? undefined : findByName(catalog.customers, customerName);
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
  void catalog.load();
}

onIonViewWillEnter(catalog.load);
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

li.chosen {
  border-color: var(--ion-color-primary);
  box-shadow: inset 0 0 0 1px var(--ion-color-primary);
}

.what {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.ok {
  align-self: center;
  color: var(--ion-color-success);
  font-size: 4rem;
}

.ok ~ h1,
.ok ~ p {
  text-align: center;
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
</style>
