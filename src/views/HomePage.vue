<!-- Inicio: a qué partes de la app puede entrar cada quien.
     El resumen diario llega en la Fase 5. -->
<template>
  <ion-page>
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>{{ session.member?.businessName || 'OutOfStock' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button @click="session.signOut()">Salir</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content v-if="session.member" class="ion-padding">
      <h1>Hola, {{ session.member.displayName }}</h1>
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
import { computed } from 'vue';
import {
  IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonItem, IonLabel, IonList, IonPage, IonTitle, IonToolbar,
} from '@ionic/vue';
import { cartOutline, cashOutline, cubeOutline, peopleOutline, walletOutline } from 'ionicons/icons';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { can } = session;

const links = computed(() => [
  { path: '/vender', label: 'Vender', icon: cashOutline, show: can('sales.create') },
  {
    path: '/inventario', label: 'Inventario', icon: cubeOutline,
    show: can('stock.view') || can('stock.adjust') || can('purchases.create') || can('products.manage'),
  },
  { path: '/compras/nueva', label: 'Registrar compra', icon: cartOutline, show: can('purchases.create') },
  { path: '/clientes', label: 'Clientes', icon: walletOutline, show: can('sales.credit') },
  { path: '/vendedores', label: 'Vendedores', icon: peopleOutline, show: session.member?.role === 'owner' },
].filter((link) => link.show));
</script>
