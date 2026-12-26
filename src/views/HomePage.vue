<!-- Inicio: cómo va el día y qué hay que atender. -->
<template>
  <SubPage :title="session.member ? `Hola, ${session.member.displayName}` : 'OutOfStock'">
    <div v-if="session.member" class="stack">
      <PendingSales />
      <ion-button v-if="can('sales.create') && !canSeeProfit" expand="block" router-link="/vender" router-direction="root">
        <ion-icon slot="start" :icon="cashOutline" aria-hidden="true" />
        Nueva venta
      </ion-button>
      <template v-if="today">
        <router-link to="/ganancias" class="today">
          <span>Hoy {{ today.profit < 0 ? 'perdiste' : 'ganaste' }}</span>
          <strong>{{ money(Math.abs(today.profit)) }}</strong>
          <span>Te pagaron {{ money(today.received) }}</span>
        </router-link>
        <ProfitBars :days="days" />
      </template>
      <HomeCard v-if="customers" to="/clientes?ver=deben" :icon="timeOutline" :tone="overdue.length ? 'warning' : 'plain'" section
        :title="owed > 0 ? `Te deben ${formatMoney(owed)}` : 'Nadie te debe'" :text="owed > 0 ? owedText : 'Aquí verás los fiados'" />
      <HomeCard v-if="products && !products.length && can('products.manage')" to="/inventario/nuevo" :icon="addCircleOutline"
        title="Crea tu primer producto" text="Nombre, precio y cuántos tienes" />
      <HomeCard v-else-if="products?.length && canSeeStock" to="/inventario" section
        :icon="low.length ? alertCircleOutline : cubeOutline" :tone="low.length ? 'warning' : 'plain'" :title="stockTitle"
        :text="low.length > 1 ? low.map((p) => p.name).join(', ') : ''" />
      <p v-if="tabs.length === 2 && !can('sales.void') && !can('reports.view')">Todavía no hay nada para ti aquí. Pídele permisos al dueño.</p>
    </div>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { IonButton, IonIcon, onIonViewWillEnter } from '@ionic/vue';
import { addCircleOutline, alertCircleOutline, cashOutline, cubeOutline, timeOutline } from 'ionicons/icons';
import HomeCard from '@/components/HomeCard.vue';
import PendingSales from '@/components/PendingSales.vue';
import ProfitBars from '@/components/ProfitBars.vue';
import SubPage from '@/components/SubPage.vue';
import { useMenu } from '@/composables/useMenu';
import { isOverdue, OVERDUE_DAYS, totalOwed, type CustomerAccount } from '@/models/Customer';
import { formatMoney } from '@/models/format';
import { isLow, type StockedProduct } from '@/models/Product';
import { lastDays, type DayProfit } from '@/models/Profit';
import { listCustomers } from '@/services/customers';
import { listProducts } from '@/services/inventory';
import { getDailyProfit } from '@/services/reports';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const DAYS = 7;
const session = useSessionStore();
const outbox = useOutboxStore();
const { can } = session;
const { tabs, canSeeStock, canSeeProfit } = useMenu();
// Un abono parcial puede dar centavos
const money = (amount: number) => formatMoney(Math.round(amount));

const customers = ref<CustomerAccount[] | null>(null);
const products = ref<StockedProduct[] | null>(null);
const days = ref<DayProfit[]>([]);
const today = computed(() => days.value.at(-1));

const owed = computed(() => totalOwed(customers.value ?? []));
const overdue = computed(() => (customers.value ?? []).filter((c) => isOverdue(c)));
const owedText = computed(() => {
  const [first, ...rest] = overdue.value;
  if (!first) return 'Toca para ver quiénes';
  return `${rest.length ? `${rest.length + 1} clientes llevan` : `${first.name} lleva`} ${OVERDUE_DAYS} días o más sin abonar`;
});
const low = computed(() => (canSeeStock.value ? products.value ?? [] : []).filter((p) => p.active && (p.units <= 0 || isLow(p))));
const stockTitle = computed(() => {
  const [first, ...rest] = low.value;
  if (!first) return 'Inventario al día';
  return rest.length ? `${rest.length + 1} productos por acabarse` : `${first.name}: ${first.units > 0 ? 'queda poco' : 'agotado'}`;
});

/** Todo esto es un resumen: sin internet se deja lo que había, sin molestar */
async function load() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  await Promise.all([
    can('sales.credit') ? listCustomers(businessId).then((r) => { customers.value = r; }) : (customers.value = null),
    canSeeStock.value || can('products.manage') ? listProducts(businessId).then((r) => { products.value = r; }) : (products.value = null),
    canSeeProfit.value ? loadDays(businessId) : (days.value = []),
  ].map((task) => Promise.resolve(task).catch((e: unknown) => console.warn(e))));
}

async function loadDays(businessId: string) {
  try {
    days.value = await getDailyProfit(businessId, lastDays(DAYS));
  } catch (e) {
    // Mejor nada que mostrar como de hoy una cifra vieja
    days.value = [];
    throw e;
  }
}

onIonViewWillEnter(load);
// Una venta que se acaba de subir ya cuenta
watch(() => outbox.sales.length, load);
</script>

<style scoped>
.today {
  display: flex;
  flex-direction: column;
  padding: 14px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
  background: var(--ion-item-background);
  color: var(--app-muted);
  text-decoration: none;
}

.today strong {
  color: var(--ion-text-color, #000);
  font-size: 2.2rem;
  line-height: 1.2;
}

p {
  margin: 0;
}
</style>
