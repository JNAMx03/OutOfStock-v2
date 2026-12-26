<!-- Inicio: a qué partes de la app puede entrar cada quien.
     El resumen diario llega en la Fase 5. -->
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
import { computed, ref } from 'vue';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonPage, IonTitle, IonToolbar,
  onIonViewWillEnter,
} from '@ionic/vue';
import { cardOutline, cartOutline, cashOutline, cubeOutline, peopleOutline, walletOutline, statsChartOutline } from 'ionicons/icons';
import OverdueNotice from '@/components/OverdueNotice.vue';
import PendingSales from '@/components/PendingSales.vue';
import { confirmAction } from '@/composables/useConfirm';
import { isOverdue } from '@/models/Customer';
import { listCustomers } from '@/services/customers';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const outbox = useOutboxStore();
const { can } = session;

// Clientes que llevan mucho sin pagar
const overdue = ref<string[]>([]);
onIonViewWillEnter(async () => {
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
});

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
  { path: '/ganancias', label: 'Ganancias', icon: statsChartOutline, show: can('reports.view') && can('costs.view') },
  { path: '/vendedores', label: 'Vendedores', icon: peopleOutline, show: session.member?.role === 'owner' },
].filter((link) => link.show));
</script>
