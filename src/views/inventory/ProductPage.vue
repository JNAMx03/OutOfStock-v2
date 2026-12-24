<!-- Un producto: cuánto queda, precios, ganancia e historial -->
<template>
  <SubPage :title="product?.name ?? 'Producto'" back="/inventario">
    <ion-spinner v-if="loading && !product" aria-label="Cargando" />
    <p v-if="notFound">Ese producto no existe.</p>
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="product">
      <FormMessage v-if="!product.active" kind="info" text="Está desactivado: no aparece para comprar ni vender." />
      <template v-if="canSeeStock">
        <p class="stock">{{ describeUnits(product.units, product.presentations) }}</p>
        <p class="detail">
          <template v-if="describeForSale(product, product.units)">Son {{ describeForSale(product, product.units) }}. </template>
          {{ product.lastCountAt ? `Se contó ${formatDaysAgo(product.lastCountAt)}.` : 'Nunca se ha contado.' }}
        </p>
      </template>

      <ion-button v-if="session.can('stock.adjust')" expand="block" :router-link="`/inventario/${id}/ajustar`">
        Contar o sacar
      </ion-button>
      <ion-button v-if="session.can('products.manage')" expand="block" fill="outline" :router-link="`/inventario/${id}/editar`">
        Editar producto
      </ion-button>

      <ion-list inset>
        <ion-list-header><ion-label>Precios</ion-label></ion-list-header>
        <ion-item v-for="p in forSale" :key="p.id">
          <ion-label>
            <h2>{{ p.name }}</h2>
            <p v-if="profitOf(p, product.averageCost) !== null">
              Cuesta {{ formatMoney(Math.round((product.averageCost ?? 0) * p.units)) }} ·
              ganas {{ formatMoney(profitOf(p, product.averageCost) ?? 0) }}
            </p>
          </ion-label>
          <ion-note slot="end">{{ formatMoney(p.price ?? 0) }}</ion-note>
        </ion-item>
        <ion-item v-if="!forSale.length"><ion-label>Todavía no tiene precio de venta.</ion-label></ion-item>
      </ion-list>

      <ion-list v-if="canSeeStock" inset>
        <ion-list-header><ion-label>Historial</ion-label></ion-list-header>
        <ion-item v-for="m in movements" :key="m.id">
          <ion-label>
            <h2>{{ LABELS[m.type] }}</h2>
            <p>{{ detail(m) }}</p>
            <p>{{ [formatDateTime(m.createdAt), m.createdBy].filter(Boolean).join(' · ') }}</p>
          </ion-label>
        </ion-item>
        <ion-item v-if="!movements.length"><ion-label>Sin movimientos todavía.</ion-label></ion-item>
      </ion-list>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { IonButton, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonSpinner } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { useProduct } from '@/composables/useProduct';
import { formatDateTime, formatDaysAgo, formatMoney } from '@/models/format';
import { describeForSale, describeUnits, profitOf } from '@/models/Product';
import { listMovements, type Movement, type MovementType } from '@/services/inventory';

const LABELS: Record<MovementType, string> = {
  purchase: 'Compra', count: 'Conteo', waste: 'Dañadas', own_use: 'Consumo', void: 'Compra anulada',
};

const movements = ref<Movement[]>([]);
const { id, session, product, notFound, loading, error, load } = useProduct(async (businessId, productId) => {
  movements.value = await listMovements(businessId, productId);
});

const canSeeStock = computed(() =>
  session.can('stock.view') || session.can('stock.adjust') || session.can('purchases.create'));
const forSale = computed(() => product.value?.presentations.filter((p) => p.forSale) ?? []);
const units = (n: number) => describeUnits(n, product.value?.presentations ?? []);

function detail(m: Movement): string {
  const note = m.note ? ` · ${m.note}` : '';
  if (m.type === 'void' && m.units === 0) return 'Sin cambios: un conteo posterior ya lo había corregido';
  if (m.type !== 'count') return `${m.units > 0 ? '+' : ''}${units(m.units)}${note}`;
  const result = m.units === 0 ? 'sin diferencia' : `${units(Math.abs(m.units))} ${m.units > 0 ? 'más' : 'menos'} de lo esperado`;
  return `Había ${units(m.counted ?? 0)}: ${result}${note}`;
}
</script>

<style scoped>
.stock {
  margin: 8px 0 0;
  font-size: 1.5rem;
  font-weight: 700;
}

.detail {
  margin: 4px 0 16px;
}
</style>
