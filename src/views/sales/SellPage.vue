<!-- Vender: qué se lleva, quién compra y cómo paga -->
<template>
  <SubPage title="Vender" back="/">
    <div v-if="done" class="stack">
      <h1>Venta guardada</h1>
      <p>{{ done.customer }} · {{ formatMoney(done.total) }} · {{ SALE_METHODS[done.method] }}</p>
      <p v-if="done.change > 0" class="big">Vueltas: {{ formatMoney(done.change) }}</p>
      <p v-if="done.method === 'credit'">Queda debiendo {{ formatMoney(done.owes) }} de esta venta.</p>
      <ion-button expand="block" @click="restart">Nueva venta</ion-button>
      <ion-button expand="block" fill="clear" router-link="/ventas">Ver ventas</ion-button>
    </div>

    <template v-else>
      <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />
      <template v-if="!loaded && error">
        <FormMessage :text="error" />
        <ion-button expand="block" fill="outline" @click="load">Reintentar</ion-button>
      </template>
      <FormMessage v-if="loaded && !rows.length" kind="info" text="No hay productos con precio. Créalos en Inventario." />

      <form v-if="rows.length" id="venta" novalidate @submit.prevent="save">
        <section>
          <h2>¿Qué se lleva?</h2>
          <ul>
            <li v-for="r in rows" :key="r.id">
              <div class="what">
                <strong>{{ r.product.name }}</strong>
                <span>{{ r.name }} · {{ formatMoney(r.price ?? 0) }}</span>
                <span v-if="canSeeStock" :class="{ short: isShort(r.product) }">
                  {{ stockText(r.product) }}
                </span>
              </div>
              <ion-button fill="outline" :disabled="locked || !quantities[r.id]" :aria-label="`Quitar ${r.name} de ${r.product.name}`"
                @click="add(r.id, -1)">
                <ion-icon slot="icon-only" :icon="removeOutline" aria-hidden="true" />
              </ion-button>
              <output :aria-label="`${r.name} de ${r.product.name}`">{{ quantities[r.id] ?? 0 }}</output>
              <ion-button :disabled="locked" :aria-label="`Agregar ${r.name} de ${r.product.name}`" @click="add(r.id, 1)">
                <ion-icon slot="icon-only" :icon="addOutline" aria-hidden="true" />
              </ion-button>
            </li>
          </ul>
        </section>

        <section>
          <h2>¿Quién compra?</h2>
          <CustomerPicker v-model:picked="picked" v-model:name="newName" :customers="customers" :disabled="locked" />
        </section>

        <section>
          <h2>¿Cómo paga?</h2>
          <ion-segment v-model="method" aria-label="Cómo paga" :disabled="locked">
            <ion-segment-button value="cash"><ion-label>Efectivo</ion-label></ion-segment-button>
            <ion-segment-button value="transfer"><ion-label>Transferencia</ion-label></ion-segment-button>
            <ion-segment-button v-if="session.can('sales.credit')" value="credit"><ion-label>Fiado</ion-label></ion-segment-button>
          </ion-segment>
          <NumberInput v-if="method === 'cash'" v-model="received" label="¿Con cuánto paga? (opcional)" money :disabled="locked" />
          <p v-if="method === 'cash' && change > 0" class="big">Vueltas: {{ formatMoney(change) }}</p>
          <template v-if="method === 'credit'">
            <NumberInput v-model="paid" label="¿Abona algo ahora? (opcional)" money :disabled="locked" />
            <ion-segment v-if="paid" v-model="paidMethod" aria-label="Cómo abona" :disabled="locked">
              <ion-segment-button v-for="(label, key) in METHODS" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
            </ion-segment>
          </template>
          <template v-if="session.member?.role === 'owner'">
            <NumberInput v-if="showDiscount" v-model="discount" label="Rebaja" money :disabled="locked" />
            <ion-button v-else fill="clear" size="small" :disabled="locked" @click="showDiscount = true">Hacer una rebaja</ion-button>
          </template>
        </section>
      </form>
      <ion-button v-if="loaded" expand="block" fill="clear" router-link="/ventas">Ver ventas</ion-button>
    </template>

    <template v-if="!done && rows.length" #footer>
      <FormMessage :text="uncertain ? UNCERTAIN : problem || error" />
      <div class="pay">
        <span class="big" aria-live="polite">{{ formatMoney(total) }}</span>
        <ion-button type="submit" form="venta" :disabled="loading">{{ loading ? 'Guardando…' : 'Guardar venta' }}</ion-button>
      </div>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { IonButton, IonIcon, IonLabel, IonSegment, IonSegmentButton, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { addOutline, removeOutline } from 'ionicons/icons';
import CustomerPicker from '@/components/CustomerPicker.vue';
import FormMessage from '@/components/FormMessage.vue';
import NumberInput from '@/components/NumberInput.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { findByName, METHODS, type CustomerAccount, type PaymentMethod } from '@/models/Customer';
import { isNetworkError } from '@/models/errors';
import { formatMoney } from '@/models/format';
import { describeStock, type StockedProduct } from '@/models/Product';
import { SALE_METHODS, subtotal, toLines, unitsOf, validateSale, type SaleDraft, type SaleMethod } from '@/models/Sale';
import { listCustomers } from '@/services/customers';
import { listProducts } from '@/services/inventory';
import { registerSale } from '@/services/sales';
import { useSessionStore } from '@/stores/session';

const UNCERTAIN = 'Se cortó la conexión y no sabemos si la venta quedó. Toca Guardar venta otra vez: no se va a duplicar.';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const products = ref<StockedProduct[]>([]);
const customers = ref<CustomerAccount[]>([]);
const loaded = ref(false);
const problem = ref('');
const done = ref<{ customer: string; total: number; method: SaleMethod; change: number; owes: number } | null>(null);

const saleId = ref(crypto.randomUUID());
const newCustomerId = ref(crypto.randomUUID());
const quantities = ref<Record<string, number>>({});
const picked = ref<CustomerAccount | null>(null);
const newName = ref('');
const method = ref<SaleMethod>('cash');
const received = ref<number | null>(null);
const paid = ref<number | null>(null);
const paidMethod = ref<PaymentMethod>('cash');
const discount = ref<number | null>(null);
const showDiscount = ref(false);
/** Primer intento de guardar; null = todavía no se ha intentado */
const firstTry = ref<number | null>(null);
/** Se perdió la respuesta: quizá ya se guardó, así que no se puede cambiar nada */
const uncertain = ref(false);
const locked = computed(() => loading.value || uncertain.value);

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

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId || uncertain.value) return;
  const [allProducts, allCustomers] = await Promise.all([listProducts(businessId), listCustomers(businessId)]);
  products.value = allProducts.filter((p) => p.active);
  customers.value = allCustomers;
  loaded.value = true;
});

async function save() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  const name = newName.value.trim();
  const sale: SaleDraft = {
    id: saleId.value,
    customerId: picked.value?.id ?? (name ? newCustomerId.value : ''),
    newCustomerName: picked.value ? '' : name,
    method: method.value,
    lines: lines.value,
    discount: discount.value ?? 0,
    paid: paid.value ?? 0,
    paidMethod: paidMethod.value,
  };
  const repeated = picked.value ? undefined : findByName(customers.value, name);
  problem.value = validateSale(sale, received.value)
    || (repeated ? `Ya tienes un cliente llamado ${repeated.name}. Escógelo de la lista o, si es otra persona, agrégale algo para distinguirla.` : '');
  if (problem.value) return;

  firstTry.value ??= Date.now();
  const secondsAgo = Math.round((Date.now() - firstTry.value) / 1000);
  const saved = await submit(async () => {
    try {
      await registerSale(businessId, sale, secondsAgo);
      uncertain.value = false;
    } catch (e) {
      uncertain.value = isNetworkError(e);
      throw e;
    }
  });
  if (!saved) return;
  done.value = {
    customer: picked.value?.name ?? name, total: total.value, method: method.value, change: change.value,
    owes: total.value - (paid.value ?? 0),
  };
}

function restart() {
  saleId.value = crypto.randomUUID();
  newCustomerId.value = crypto.randomUUID();
  quantities.value = {};
  picked.value = null;
  newName.value = '';
  method.value = 'cash';
  received.value = null;
  paid.value = null;
  paidMethod.value = 'cash';
  discount.value = null;
  showDiscount.value = false;
  firstTry.value = null;
  problem.value = '';
  done.value = null;
  void load();
}

onIonViewWillEnter(load);
</script>

<style scoped>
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
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-block: 8px;
  border-bottom: 1px solid var(--ion-color-step-150, #ddd);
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
