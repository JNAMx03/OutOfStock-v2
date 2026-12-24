<!-- Un producto: cuánto queda, precio y ganancia. El historial está en "Ver más" -->
<template>
  <SubPage :title="product?.name ?? 'Producto'" back="/inventario">
    <ion-spinner v-if="loading && !product" aria-label="Cargando" />
    <p v-if="notFound">Ese producto no existe.</p>
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="product">
      <FormMessage v-if="!product.active" kind="info" text="Está desactivado: no aparece para comprar ni vender." />
      <p v-if="canSeeStock" class="stock">{{ describeStock(product, product.units) }}</p>
      <p v-for="p in forSale" :key="p.id">
        {{ p.name }}: <strong>{{ formatMoney(p.price ?? 0) }}</strong>
        <template v-if="profitOf(p, product.averageCost) !== null">
          <br>Te cuesta {{ formatMoney(Math.round((product.averageCost ?? 0) * p.units)) }} y
          ganas {{ formatMoney(profitOf(p, product.averageCost) ?? 0) }}
        </template>
      </p>
      <p v-if="!forSale.length">Todavía no tiene precio de venta.</p>

      <ion-button v-if="session.can('stock.adjust')" expand="block" :router-link="`/inventario/${id}/cantidad`">
        Corregir cantidad
      </ion-button>
      <ion-button v-if="session.can('products.manage')" expand="block" fill="outline" :router-link="`/inventario/${id}/editar`">
        Editar nombre o precio
      </ion-button>
      <ion-button v-if="canSeeStock" expand="block" fill="clear" :aria-expanded="more" @click="more = !more">
        {{ more ? 'Ver menos' : 'Ver más' }}
      </ion-button>
      <ion-button v-if="more && session.can('stock.adjust')" expand="block" fill="outline" :router-link="`/inventario/${id}/sacar`">
        Sacar dañadas o consumo
      </ion-button>

      <ion-list v-if="more && canSeeStock" inset>
        <ion-list-header><ion-label>Historial</ion-label></ion-list-header>
        <ion-item v-for="m in movements" :key="m.id">
          <ion-label>
            <h2>{{ m.type === 'void' && m.fromSale ? 'Venta anulada' : LABELS[m.type] }}</h2>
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
import { IonButton, IonItem, IonLabel, IonList, IonListHeader, IonSpinner } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { useProduct } from '@/composables/useProduct';
import { formatDateTime, formatMoney } from '@/models/format';
import { describeStock, profitOf } from '@/models/Product';
import { listMovements, type Movement, type MovementType } from '@/services/inventory';

const LABELS: Record<MovementType, string> = {
  purchase: 'Compra', count: 'Cantidad corregida', waste: 'Dañadas', own_use: 'Consumo', sale: 'Venta', void: 'Compra anulada',
};

const movements = ref<Movement[]>([]);
const more = ref(false);
const { id, session, product, notFound, loading, error, load } = useProduct(async (businessId, productId) => {
  movements.value = await listMovements(businessId, productId);
});

const canSeeStock = computed(() =>
  session.can('stock.view') || session.can('stock.adjust') || session.can('purchases.create'));
const forSale = computed(() => product.value?.presentations.filter((p) => p.forSale) ?? []);
const units = (n: number) => (product.value ? describeStock(product.value, n) : '');

function detail(m: Movement): string {
  const note = m.note ? ` · ${m.note}` : '';
  if (m.units === 0 && m.type !== 'count') return 'Sin cambios: un conteo posterior ya lo tenía en cuenta';
  if (m.type !== 'count') return `${m.units > 0 ? '+' : ''}${units(m.units)}${note}`;
  // Primer conteo: antes no había nada con qué comparar
  if (m.units !== 0 && m.units === m.counted) return `Había ${units(m.counted)}${note}`;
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
</style>
