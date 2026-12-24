<!-- Existencias de cada producto, con avisos de poco inventario y de conteo -->
<template>
  <SubPage title="Inventario" back="/">
    <div class="stack">
      <ion-button v-if="session.can('purchases.create') && active.length" expand="block" router-link="/compras/nueva">
        Registrar compra
      </ion-button>
      <FormMessage :text="error" />
      <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
      <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />
      <FormMessage v-if="session.can('stock.adjust') && toCount.length" kind="info"
        :text="`Toca contar: ${toCount.join(', ')}. Entra a cada producto para hacerlo.`" />
    </div>

    <template v-if="loaded">
      <p v-if="!products.length">Todavía no hay productos.</p>
      <ion-list v-if="active.length" inset>
        <ion-item v-for="p in active" :key="p.id" :router-link="`/inventario/${p.id}`" detail>
          <ion-label>
            <h2>{{ p.name }}</h2>
            <template v-if="canSeeStock">
              <p>{{ describeUnits(p.units, p.presentations) }}</p>
              <p v-if="describeForSale(p, p.units)">Son {{ describeForSale(p, p.units) }}</p>
            </template>
          </ion-label>
          <ion-badge v-if="canSeeStock && p.units < 0" slot="end" color="danger">Hay que contar</ion-badge>
          <ion-badge v-else-if="canSeeStock && p.units === 0" slot="end" color="danger">Agotado</ion-badge>
          <ion-badge v-else-if="canSeeStock && isLow(p)" slot="end" color="warning">Queda poco</ion-badge>
        </ion-item>
      </ion-list>

      <ion-button v-if="session.can('products.manage')" expand="block" fill="outline" router-link="/inventario/nuevo">
        Nuevo producto
      </ion-button>
      <ion-button v-if="canSeeStock" expand="block" fill="clear" router-link="/compras">Ver compras</ion-button>

      <ion-list v-if="inactive.length && session.can('products.manage')" inset>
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
  IonBadge, IonButton, IonItem, IonLabel, IonList, IonListHeader, IonSpinner, onIonViewWillEnter,
} from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { describeForSale, describeUnits, isLow, needsCount, type StockedProduct } from '@/models/Product';
import { listProducts } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const products = ref<StockedProduct[]>([]);
const loaded = ref(false);

const active = computed(() => products.value.filter((p) => p.active));
const inactive = computed(() => products.value.filter((p) => !p.active));
const toCount = computed(() => active.value.filter((p) => needsCount(p)).map((p) => p.name));
/** Los mismos permisos que pide la base para leer los movimientos */
const canSeeStock = computed(() =>
  session.can('stock.view') || session.can('stock.adjust') || session.can('purchases.create'));

const load = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  products.value = await listProducts(businessId);
  loaded.value = true;
});

onIonViewWillEnter(load);
</script>
