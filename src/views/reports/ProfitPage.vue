<!-- Ganancias: cuánto quedó de lo que ya pagaron, por día, semana o mes -->
<template>
  <SubPage title="Ganancias" back="/">
    <PendingSales />
    <ion-segment v-model="period" aria-label="Qué período ver">
      <ion-segment-button v-for="(label, key) in PERIODS" :key="key" :value="key"><ion-label>{{ label }}</ion-label></ion-segment-button>
    </ion-segment>
    <div class="when">
      <ion-button fill="clear" aria-label="Anterior" @click="back++"><ion-icon slot="icon-only" :icon="chevronBackOutline" aria-hidden="true" /></ion-button>
      <strong aria-live="polite">{{ range.label }}</strong>
      <ion-button fill="clear" aria-label="Siguiente" :disabled="back === 0" @click="back--"><ion-icon slot="icon-only" :icon="chevronForwardOutline" aria-hidden="true" /></ion-button>
    </div>

    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !report" aria-label="Cargando" />

    <template v-if="report && sum">
      <p class="hint">{{ sum.profit < 0 ? 'Perdiste' : 'Ganaste' }}</p>
      <p class="profit">{{ money(Math.abs(sum.profit)) }}</p>
      <p>Te pagaron {{ money(sum.received) }} · Te costó {{ money(sum.cost) }}</p>
      <p v-if="sum.noCost > 0">
        {{ money(sum.noCost) }} no suman en la ganancia porque falta el costo.
        {{ report.manualDebts > 0 ? 'Pasa con los fiados anotados a mano y con lo que no tiene compra registrada.' : 'Registra la compra y se corrige solo.' }}
      </p>
      <p v-if="report.waste > 0">Aparte, perdiste {{ money(report.waste) }} en producto dañado.</p>
      <p v-if="report.ownUse > 0">Aparte, consumieron {{ money(report.ownUse) }} en la casa.</p>
      <p v-if="report.owed > 0">Hoy te deben {{ money(report.owed) }}. Los fiados suman cuando te pagan.</p>

      <ion-list v-if="rows.length" inset>
        <ion-list-header><ion-label>Por producto</ion-label></ion-list-header>
        <ion-item v-for="r in rows" :key="r.id">
          <ion-label>
            <h2>{{ r.name }}</h2>
            <p>{{ r.sold }}</p>
          </ion-label>
          <strong slot="end">{{ r.profit }}</strong>
        </ion-item>
      </ion-list>
      <p v-else>No hubo ventas ni abonos.</p>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonSegment, IonSegmentButton, IonSpinner,
  onIonViewWillEnter,
} from '@ionic/vue';
import { chevronBackOutline, chevronForwardOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import PendingSales from '@/components/PendingSales.vue';
import SubPage from '@/components/SubPage.vue';
import { errorMessage } from '@/models/errors';
import { formatMoney } from '@/models/format';
import { describeStock, type StockedProduct } from '@/models/Product';
import { byProfit, PERIODS, periodRange, totals, type Period, type ProfitReport } from '@/models/Profit';
import { listProducts } from '@/services/inventory';
import { getProfit } from '@/services/reports';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const period = ref<Period>('day');
const back = ref(0);
const report = ref<ProfitReport | null>(null);
const products = ref<StockedProduct[]>([]);
const loading = ref(false);
const error = ref('');

const range = ref(periodRange(period.value));
const sum = computed(() => report.value && totals(report.value));
// Un abono parcial puede dar centavos
const money = (amount: number) => formatMoney(Math.round(amount));

const rows = computed(() => byProfit(report.value?.products ?? []).map((p) => {
  const product = products.value.find((x) => x.id === p.id);
  const quantity = product ? describeStock(product, p.units) : `${p.units} unidades`;
  return {
    id: p.id, name: p.name,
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
    const [list, result] = await Promise.all([
      listProducts(businessId), getProfit(businessId, range.value.from, range.value.to),
    ]);
    if (mine !== request) return;
    products.value = list;
    report.value = result;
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
watch(() => outbox.sales.length, load);
onIonViewWillEnter(load);
</script>

<style scoped>
p {
  margin: 8px 0;
}

.when {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-block: 8px;
}

.hint {
  margin: 0;
}

.profit {
  margin: 0;
  font-size: 2rem;
  font-weight: 700;
}

ion-segment-button {
  text-transform: none;
  letter-spacing: 0;
}
</style>
