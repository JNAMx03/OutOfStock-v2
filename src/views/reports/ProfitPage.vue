<!-- Ganancias: cuánto quedó de lo que ya pagaron, por día, semana o mes -->
<template>
  <SubPage title="Ganancias" back="/mas">
    <PendingUploads />
    <ion-segment v-model="period" aria-label="Qué período ver">
      <ion-segment-button v-for="(label, key) in PERIODS" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
    </ion-segment>
    <PeriodNav v-model="back" :label="range.label" />

    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !report" aria-label="Cargando" />

    <div v-if="report && sum" class="stack">
      <section class="panel">
        <p>{{ sum.profit < 0 ? 'Perdiste' : 'Ganaste' }}</p>
        <p class="figure">{{ money(Math.abs(sum.profit)) }}</p>
        <p>de {{ money(sum.received) }} que te pagaron</p>
        <template v-if="split.length">
          <div class="split" aria-hidden="true"><span v-for="x in split" :key="x.label" :class="x.kind" :style="{ flexGrow: x.amount }" /></div>
          <ul>
            <li v-for="x in split" :key="x.label"><i :class="x.kind" aria-hidden="true" />{{ x.label }} <strong>{{ money(x.amount) }}</strong></li>
          </ul>
        </template>
        <p v-if="sum.noCost > 0" class="note">
          Lo que no tiene costo no suma en la ganancia.
          {{ report.manualDebts > 0 ? 'Pasa con los fiados anotados a mano y con lo que no tiene compra registrada.' : 'Registra la compra y se corrige solo.' }}
        </p>
      </section>

      <ProfitBars v-if="bars.length" :key="range.label" :title="period === 'week' ? 'Ganancia por día' : 'Ganancia por semana'" :bars="bars" />

      <section v-if="rows.length" class="panel">
        <h2>Qué te deja más</h2>
        <div v-for="r in rows" :key="r.id" class="product">
          <div><strong>{{ r.name }}</strong><strong>{{ r.profit }}</strong></div>
          <p>{{ r.sold }}</p>
          <div class="track" aria-hidden="true"><span :style="{ width: `${r.share}%` }" /></div>
        </div>
      </section>
      <p v-else>No hubo ventas ni abonos.</p>

      <section v-if="report.waste > 0 || report.ownUse > 0 || report.owed > 0" class="panel">
        <h2>Aparte</h2>
        <p v-if="report.waste > 0">Perdiste {{ money(report.waste) }} en producto dañado.</p>
        <p v-if="report.ownUse > 0">Consumieron {{ money(report.ownUse) }} en la casa.</p>
        <p v-if="report.owed > 0">Hoy te deben {{ money(report.owed) }}. Los fiados suman cuando te pagan.</p>
      </section>
    </div>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  IonButton, IonLabel, IonSegment, IonSegmentButton, IonSpinner,
  onIonViewWillEnter,
} from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import PendingUploads from '@/components/PendingUploads.vue';
import PeriodNav from '@/components/PeriodNav.vue';
import ProfitBars from '@/components/ProfitBars.vue';
import SubPage from '@/components/SubPage.vue';
import { errorMessage } from '@/models/errors';
import { formatMoney } from '@/models/format';
import { describeStock, type StockedProduct } from '@/models/Product';
import {
  byProfit, PERIODS, periodRange, splitPeriod, toBars, totals, type Period, type ProfitBar, type ProfitReport,
} from '@/models/Profit';
import { listProducts } from '@/services/inventory';
import { getDailyProfit, getProfit } from '@/services/reports';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const period = ref<Period>('day');
const back = ref(0);
const report = ref<ProfitReport | null>(null);
const bars = ref<ProfitBar[]>([]);
const products = ref<StockedProduct[]>([]);
const loading = ref(false);
const error = ref('');

const range = ref(periodRange(period.value));
const sum = computed(() => report.value && totals(report.value));
// Un abono parcial puede dar centavos
const money = (amount: number) => formatMoney(Math.round(amount));

/** En qué se reparte lo que pagaron. Con pérdida no hay nada que repartir. */
const split = computed(() => (!sum.value || sum.value.profit < 0 ? [] : [
  { kind: 'kept', label: 'Te quedó', amount: sum.value.profit },
  { kind: 'cost', label: 'Te costó', amount: sum.value.cost },
  { kind: 'unknown', label: 'Falta el costo', amount: sum.value.noCost },
].filter((x) => Math.round(x.amount) > 0)));

const best = computed(() => Math.max(1, ...(report.value?.products ?? []).map((p) => p.collected - p.cost)));
const rows = computed(() => byProfit(report.value?.products ?? []).map((p) => {
  const product = products.value.find((x) => x.id === p.id);
  const quantity = product ? describeStock(product, p.units) : `${p.units} unidades`;
  return {
    id: p.id, name: p.name, share: Math.max(0, ((p.collected - p.cost) / best.value) * 100),
    sold: p.units ? `Vendido: ${quantity}` : 'Pagos de ventas anteriores',
    profit: p.collected === 0 && p.cost === 0 ? (p.noCost > 0 ? 'Falta el costo' : 'Sin cobrar') : money(p.collected - p.cost),
  };
}));

// Al cambiar de fecha rápido, solo cuenta la última respuesta
let request = 0;
async function load() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  const mine = ++request;
  range.value = periodRange(period.value, back.value);
  loading.value = true;
  error.value = '';
  try {
    const { from, to } = range.value;
    // Un día es una sola barra: no hace falta gráfica
    const cuts = period.value === 'day' ? [] : splitPeriod(period.value, from, to);
    const [list, result, parts] = await Promise.all([
      listProducts(businessId), getProfit(businessId, from, to), cuts.length ? getDailyProfit(businessId, cuts) : [],
    ]);
    if (mine !== request) return;
    products.value = list;
    report.value = result;
    bars.value = toBars(parts, cuts, period.value);
  } catch (e) {
    if (mine !== request) return;
    console.warn(e);
    // Sin cifras de otra fecha debajo del nuevo título
    report.value = null;
    error.value = errorMessage(e);
  } finally {
    if (mine === request) loading.value = false;
  }
}

watch(period, () => {
  report.value = null;
  // Si ya estaba en 0, el otro "watch" no se entera
  if (back.value) back.value = 0;
  else void load();
});
watch(back, () => {
  report.value = null;
  void load();
});
watch(() => outbox.items.length, load);
onIonViewWillEnter(load);
</script>

<style scoped>
.stack p {
  margin: 0;
}

.split {
  display: flex;
  gap: 2px;
  height: 12px;
  margin-top: 12px;
}

.split span {
  min-width: 4px;
  border-radius: 3px;
}

.kept {
  background: var(--ion-color-primary);
}

.cost {
  background: rgba(var(--ion-color-primary-rgb), 0.35);
}

.unknown {
  background: var(--ion-color-medium);
}

ul {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

li i {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-inline-end: 6px;
  border-radius: 3px;
}

.note {
  padding-top: 8px;
}

.product {
  margin-top: 12px;
}

.product > div:first-child {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.track {
  height: 6px;
  margin-top: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: rgba(var(--ion-color-primary-rgb), 0.16);
}

.track span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--ion-color-primary);
}

ion-segment-button {
  text-transform: none;
  letter-spacing: 0;
}
</style>
