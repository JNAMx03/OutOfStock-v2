<!-- Últimas ventas -->
<template>
  <SubPage title="Ventas" back="/mas">
    <PendingSales detail />
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />
    <p v-if="loaded && !sales.length && !outbox.sales.length">Todavía no hay ventas.</p>
    <ion-list v-if="sales.length" inset>
      <ion-item v-for="s in sales" :key="s.id" :router-link="`/ventas/${s.id}`" detail>
        <ion-label>
          <h2>{{ s.customerName }}{{ s.voided ? ' (anulada)' : '' }}</h2>
          <p>{{ SALE_METHODS[s.method] }} · {{ formatDateTime(s.soldAt) }}{{ s.createdBy ? ` · ${s.createdBy}` : '' }}</p>
        </ion-label>
        <span slot="end">{{ formatMoney(s.total) }}</span>
      </ion-item>
    </ion-list>
    <ion-button v-if="loaded && session.can('reports.view')" expand="block" fill="clear" router-link="/ventas/descargar">
      Descargar para Excel
    </ion-button>
  </SubPage>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { IonButton, IonItem, IonLabel, IonList, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import PendingSales from '@/components/PendingSales.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { formatDateTime, formatMoney } from '@/models/format';
import { SALE_METHODS } from '@/models/Sale';
import { listSales, type SaleSummary } from '@/services/sales';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const { loading, error, submit } = useSubmit();
const sales = ref<SaleSummary[]>([]);
const loaded = ref(false);

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  sales.value = await listSales(businessId);
  loaded.value = true;
});

// Al subir una venta pasa de "por subir" a la lista normal
watch(() => outbox.sales.length, load);
onIonViewWillEnter(load);
</script>
