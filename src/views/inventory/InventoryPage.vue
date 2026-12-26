<!-- Qué hay y a cómo se vende -->
<template>
  <SubPage title="Inventario">
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />

    <template v-if="loaded">
      <p v-if="!products.length">
        {{ canManage ? 'Crea tu primer producto: nombre, precio y cuántos tienes.' : 'Todavía no hay productos.' }}
      </p>
      <div class="stack">
        <ion-item v-for="p in active" :key="p.id" class="card" :router-link="`/inventario/${p.id}`" lines="none" detail>
          <IconTile slot="start" :icon="beerOutline" :tone="canSeeStock && needsCare(p) ? 'warning' : 'plain'" />
          <ion-label class="ion-text-wrap">
            <div class="row">
              <h2>{{ p.name }}</h2>
              <span v-if="mainPresentation(p)">{{ formatMoney(mainPresentation(p)?.price ?? 0) }}</span>
            </div>
            <template v-if="canSeeStock">
              <div class="row">
                <p>{{ describeStock(p, p.units) }}</p>
                <ion-badge v-if="p.units < 0" color="danger">Corrige la cantidad</ion-badge>
                <ion-badge v-else-if="p.units === 0" color="danger">Agotado</ion-badge>
                <ion-badge v-else-if="isLow(p)" color="warning">Queda poco</ion-badge>
              </div>
              <!-- Comparada con la cerveza que más hay -->
              <div class="track" aria-hidden="true"><div :class="{ low: needsCare(p) }" :style="{ width: `${share(p)}%` }" /></div>
            </template>
          </ion-label>
        </ion-item>

        <ion-button v-if="session.can('purchases.create') && active.length" expand="block" router-link="/compras/nueva">
          <ion-icon slot="start" :icon="cartOutline" aria-hidden="true" />
          Registrar compra
        </ion-button>
        <ion-button v-if="canManage" expand="block" :fill="active.length ? 'outline' : 'solid'" router-link="/inventario/nuevo">
          <ion-icon slot="start" :icon="addOutline" aria-hidden="true" />
          Nuevo producto
        </ion-button>
      </div>

      <ion-list v-if="inactive.length && canManage" inset>
        <ion-list-header><ion-label>Desactivados</ion-label></ion-list-header>
        <ion-item v-for="p in inactive" :key="p.id" :router-link="`/inventario/${p.id}`" detail>
          <ion-label>{{ p.name }}</ion-label>
        </ion-item>
      </ion-list>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  IonBadge, IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonSpinner, onIonViewWillEnter,
} from '@ionic/vue';
import { addOutline, beerOutline, cartOutline } from 'ionicons/icons';
import IconTile from '@/components/IconTile.vue';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { formatMoney } from '@/models/format';
import { describeStock, isLow, mainPresentation, type StockedProduct } from '@/models/Product';
import { listProducts } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const products = ref<StockedProduct[]>([]);
const loaded = ref(false);

const active = computed(() => products.value.filter((p) => p.active));
const inactive = computed(() => products.value.filter((p) => !p.active));
const canManage = computed(() => session.can('products.manage'));
/** Los mismos permisos que pide la base para leer los movimientos */
const canSeeStock = computed(() =>
  session.can('stock.view') || session.can('stock.adjust') || session.can('purchases.create'));

const needsCare = (p: StockedProduct) => p.units <= 0 || isLow(p);
const most = computed(() => Math.max(1, ...active.value.map((p) => p.units)));
const share = (p: StockedProduct) => Math.max(0, (p.units / most.value) * 100);

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  products.value = await listProducts(businessId);
  loaded.value = true;
});

onIonViewWillEnter(load);
</script>

<style scoped>
.card {
  --padding-top: 6px;
  --padding-bottom: 6px;
  border: 1px solid var(--app-line);
  border-radius: var(--app-radius);
}

.stack {
  gap: 10px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

h2 {
  font-weight: 600;
}

.track {
  height: 6px;
  margin-top: 8px;
  overflow: hidden;
  border-radius: 3px;
  background: rgba(var(--ion-color-primary-rgb), 0.16);
}

.track div {
  height: 100%;
  border-radius: 3px;
  background: var(--ion-color-primary);
}

.track .low {
  background: var(--ion-color-warning);
}
</style>
