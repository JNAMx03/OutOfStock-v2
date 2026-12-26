<!-- Un producto: cuánto queda, precio y ganancia. El historial está en "Ver más" -->
<template>
  <SubPage :title="product?.name ?? 'Producto'" back="/inventario">
    <ion-spinner v-if="loading && !product" aria-label="Cargando" />
    <p v-if="notFound">Ese producto no existe.</p>
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="product">
      <FormMessage v-if="!product.active" kind="info" text="Está desactivado: no aparece para comprar ni vender." />
      <div class="stack">
        <div v-if="canSeeStock" class="panel">
          <p>Quedan</p>
          <p class="figure stock">{{ describeStock(product, product.units) }}</p>
          <p v-if="product.active && product.units > 0 && isLow(product)" class="low">Queda poco</p>
        </div>
        <div v-for="p in forSale" :key="p.id" class="panel">
          <p>{{ p.name }}</p>
          <p class="figure stock">{{ formatMoney(p.price ?? 0) }}</p>
          <p v-if="profitOf(p, product.averageCost) !== null">
            Te cuesta {{ formatMoney(Math.round((product.averageCost ?? 0) * p.units)) }} y
            ganas <strong>{{ formatMoney(profitOf(p, product.averageCost) ?? 0) }}</strong>
          </p>
        </div>
        <p v-if="!forSale.length">Todavía no tiene precio de venta.</p>

        <ion-button v-if="session.can('stock.adjust')" expand="block" :router-link="`/inventario/${id}/cantidad`">
          <ion-icon slot="start" :icon="clipboardOutline" aria-hidden="true" />
          Corregir cantidad
        </ion-button>
        <ion-button v-if="session.can('products.manage')" expand="block" fill="outline" :router-link="`/inventario/${id}/editar`">
          <ion-icon slot="start" :icon="createOutline" aria-hidden="true" />
          Editar nombre o precio
        </ion-button>
        <ion-button v-if="canSeeStock" expand="block" fill="clear" :aria-expanded="more" @click="more = !more">
          {{ more ? 'Ver menos' : 'Ver más' }}
        </ion-button>
        <ion-button v-if="more && session.can('stock.adjust')" expand="block" fill="outline" :router-link="`/inventario/${id}/sacar`">
          <ion-icon slot="start" :icon="trashBinOutline" aria-hidden="true" />
          Sacar dañadas o consumo
        </ion-button>

      </div>

      <ion-list v-if="more && canSeeStock" inset>
        <ion-list-header><ion-label>Historial</ion-label></ion-list-header>
        <ion-item v-for="m in movements" :key="m.id">
          <IconTile slot="start" :icon="ICONS[m.type]" />
          <ion-label class="ion-text-wrap">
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
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonSpinner } from '@ionic/vue';
import {
  beerOutline, cartOutline, clipboardOutline, closeCircleOutline, createOutline, receiptOutline, trashBinOutline,
} from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import SubPage from '@/components/SubPage.vue';
import { useProduct } from '@/composables/useProduct';
import { formatDateTime, formatMoney } from '@/models/format';
import { describeStock, isLow, profitOf } from '@/models/Product';
import { listMovements, type Movement, type MovementType } from '@/services/inventory';

const LABELS: Record<MovementType, string> = {
  purchase: 'Compra', count: 'Cantidad corregida', waste: 'Dañadas', own_use: 'Consumo', sale: 'Venta', void: 'Compra anulada',
};
const ICONS: Record<MovementType, string> = {
  purchase: cartOutline, count: clipboardOutline, waste: trashBinOutline, own_use: beerOutline, sale: receiptOutline, void: closeCircleOutline,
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
.panel .stock {
  font-size: 1.7rem;
}

.panel strong {
  color: var(--ion-text-color, #000);
}

.panel .low {
  color: var(--ion-text-color, #000);
  font-weight: 600;
}

.stack > p {
  margin: 0;
}
</style>
