<!-- Inicio: avisos, resumen de hoy y a qué partes de la app puede entrar cada quien. -->
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>{{ session.member?.businessName || 'OutOfStock' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="signOut">Salir</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content v-if="session.member" class="ion-padding">
      <h1>Hola, {{ session.member.displayName }}</h1>
      <PendingSales />
      <TodaySummary v-if="today" :profit="today.profit" :received="today.received" />
      <OverdueNotice :names="overdue" />
      <ion-list v-if="links.length" inset>
        <ion-item v-for="link in links" :key="link.path" :router-link="link.path" detail>
          <ion-icon slot="start" :icon="link.icon" aria-hidden="true" />
          <ion-label>{{ link.label }}</ion-label>
        </ion-item>
      </ion-list>
      <p v-else>Todavía no hay nada para ti aquí. Pídele permisos al dueño.</p>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonPage, IonTitle, IonToolbar,
  onIonViewWillEnter,
} from '@ionic/vue';
import { cardOutline, cartOutline, cashOutline, cubeOutline, peopleOutline, walletOutline, statsChartOutline } from 'ionicons/icons';
import OverdueNotice from '@/components/OverdueNotice.vue';
import PendingSales from '@/components/PendingSales.vue';
import TodaySummary from '@/components/TodaySummary.vue';
import { confirmAction } from '@/composables/useConfirm';
import { isOverdue } from '@/models/Customer';
import { periodRange, totals } from '@/models/Profit';
import { listCustomers } from '@/services/customers';
import { getProfit } from '@/services/reports';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const { can } = session;

// Clientes que llevan mucho sin pagar
const overdue = ref<string[]>([]);
async function loadOverdue() {
  const businessId = session.member?.businessId;
  if (!businessId || !can('sales.credit')) {
    overdue.value = [];
    return;
  }
  try {
    overdue.value = (await listCustomers(businessId)).filter((c) => isOverdue(c)).map((c) => c.name);
  } catch (e) {
    // Es solo un recordatorio: sin internet se deja lo que había, sin molestar
    console.warn(e);
  }
}

const seesProfit = computed(() => can('reports.view') && can('costs.view'));
const today = ref<{ profit: number; received: number } | null>(null);
async function loadToday() {
  const businessId = session.member?.businessId;
  if (!businessId || !seesProfit.value) {
    today.value = null;
    return;
  }
  try {
    const { from, to } = periodRange('day');
    today.value = totals(await getProfit(businessId, from, to));
  } catch (e) {
    // Mejor nada que mostrar como de hoy una cifra vieja
    today.value = null;
    console.warn(e);
  }
}

onIonViewWillEnter(() => Promise.all([loadOverdue(), loadToday()]));
// Una venta que se acaba de subir ya cuenta
watch(() => outbox.sales.length, loadToday);

async function signOut() {
  const count = outbox.sales.length;
  const accepted = !count || await confirmAction(count === 1 ? 'Hay 1 venta sin subir' : `Hay ${count} ventas sin subir`,
    'Quedan guardadas en este celular, pero solo se suben cuando vuelvas a entrar aquí con tu cuenta.', 'Salir');
  if (accepted) await session.signOut();
}

const links = computed(() => [
  { path: '/vender', label: 'Vender', icon: cashOutline, show: can('sales.create') },
  {
    path: '/inventario', label: 'Inventario', icon: cubeOutline,
    show: can('stock.view') || can('stock.adjust') || can('purchases.create') || can('products.manage'),
  },
  { path: '/compras/nueva', label: 'Registrar compra', icon: cartOutline, show: can('purchases.create') },
  { path: '/clientes', label: 'Clientes', icon: walletOutline, show: can('sales.credit') },
  { path: '/dinero', label: 'Dinero', icon: cardOutline, show: can('reports.view') },
  { path: '/ganancias', label: 'Ganancias', icon: statsChartOutline, show: seesProfit.value },
  { path: '/vendedores', label: 'Vendedores', icon: peopleOutline, show: session.member?.role === 'owner' },
].filter((link) => link.show));
</script>
