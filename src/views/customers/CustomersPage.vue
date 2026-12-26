<!-- Todos los clientes, con filtro de los que deben -->
<template>
  <SubPage title="Clientes">
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />

    <template v-if="loaded">
      <div class="stack">
        <div class="panel">
          <p>Te deben</p>
          <p class="figure">{{ formatMoney(totalOwed(customers)) }}</p>
          <p>{{ summary }}</p>
        </div>
        <ion-button expand="block" :fill="customers.length ? 'outline' : 'solid'" router-link="/clientes/nuevo">
          <ion-icon slot="start" :icon="personAddOutline" aria-hidden="true" />
          Nuevo cliente
        </ion-button>
      </div>
      <template v-if="customers.length">
        <ion-searchbar v-model="query" placeholder="Buscar por nombre o teléfono" aria-label="Buscar cliente" />
        <ion-segment v-model="filter" aria-label="Qué clientes mostrar">
          <ion-segment-button value="all"><ion-label>Todos</ion-label></ion-segment-button>
          <ion-segment-button value="debtors"><ion-label>Deben ({{ debtors }})</ion-label></ion-segment-button>
        </ion-segment>
        <ion-list v-if="shown.length" inset>
          <ion-item v-for="c in shown" :key="c.id" :router-link="`/clientes/${c.id}`" detail>
            <IconTile slot="start" :name="c.name" :tone="isOverdue(c) ? 'warning' : 'plain'" />
            <ion-label class="ion-text-wrap">
              <h2>{{ c.name }}</h2>
              <p v-if="isOverdue(c) && c.owingSince" class="overdue">No paga {{ formatDaysAgo(c.owingSince) }}</p>
              <p v-else-if="c.balance > 0">{{ c.lastPaymentAt ? `Abonó ${formatDaysAgo(c.lastPaymentAt)}` : 'Sin abonos todavía' }}</p>
            </ion-label>
            <ion-note slot="end" :color="c.balance > 0 ? 'danger' : undefined">
              {{ c.balance > 0 ? formatMoney(c.balance) : 'Al día' }}
            </ion-note>
          </ion-item>
        </ion-list>
        <p v-else>{{ query ? 'Nadie coincide con esa búsqueda.' : 'Nadie te debe.' }}</p>
      </template>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  IonButton, IonIcon, IonItem, IonLabel, IonList, IonNote, IonSearchbar, IonSegment, IonSegmentButton, IonSpinner,
  onIonViewWillEnter,
} from '@ionic/vue';
import { personAddOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { isOverdue, OVERDUE_DAYS, searchCustomers, totalOwed, type CustomerAccount } from '@/models/Customer';
import { formatDaysAgo, formatMoney } from '@/models/format';
import { listCustomers } from '@/services/customers';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const customers = ref<CustomerAccount[]>([]);
const loaded = ref(false);
const query = ref('');
const filter = ref<'all' | 'debtors'>(useRoute().query.ver === 'deben' ? 'debtors' : 'all');
const debtors = computed(() => customers.value.filter((c) => c.balance > 0).length);
const summary = computed(() => {
  if (!customers.value.length) return 'Todavía no hay clientes. También se crean solos al vender.';
  if (!debtors.value) return 'Todos están al día';
  const late = customers.value.filter((c) => isOverdue(c)).length;
  return `${debtors.value === 1 ? '1 cliente' : `${debtors.value} clientes`}${late ? ` · ${late} sin pagar hace ${OVERDUE_DAYS} días o más` : ''}`;
});
const shown = computed(() => searchCustomers(customers.value, query.value, filter.value === 'debtors'));

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  customers.value = await listCustomers(businessId);
  loaded.value = true;
});

onIonViewWillEnter(load);
</script>

<style scoped>
.stack {
  margin-bottom: 8px;
}

ion-note {
  font-size: 1rem;
  font-weight: 600;
}

.overdue {
  color: var(--ion-color-danger);
  font-weight: 700;
}

ion-segment-button {
  text-transform: none;
  letter-spacing: 0;
}
</style>
