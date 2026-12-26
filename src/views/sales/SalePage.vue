<!-- Una venta: qué se llevó, cómo pagó, y anularla -->
<template>
  <SubPage title="Venta" back="/ventas">
    <ion-spinner v-if="loading && !sale" aria-label="Cargando" />
    <p v-if="notFound">Esa venta no existe.</p>
    <FormMessage :text="error" />
    <ion-button v-if="error && !sale" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="sale">
      <FormMessage v-if="sale.voided" kind="info" text="Esta venta está anulada." />
      <div class="panel head">
        <IconTile :icon="METHOD_ICONS[sale.method]" />
        <div>
          <p class="figure">{{ formatMoney(sale.total) }}</p>
          <p><strong>{{ sale.customerName }}</strong> · {{ SALE_METHODS[sale.method] }}</p>
          <p>{{ formatDateTime(sale.soldAt) }}{{ sale.createdBy ? ` · ${sale.createdBy}` : '' }}</p>
        </div>
      </div>
      <ion-list inset>
        <ion-item v-for="l in sale.lines" :key="l.id">
          <IconTile slot="start" :icon="beerOutline" />
          <ion-label class="ion-text-wrap">
            <h2>{{ l.productName }}</h2>
            <p>{{ l.quantity }} {{ plural(l.presentation, l.quantity).toLowerCase() }} a {{ formatMoney(l.price) }}</p>
            <p v-if="l.listPrice !== null && l.listPrice !== l.price">El precio del producto era {{ formatMoney(l.listPrice) }}</p>
          </ion-label>
          <span slot="end">{{ formatMoney(l.price * l.quantity) }}</span>
        </ion-item>
        <ion-item v-if="sale.discount > 0">
          <ion-label>Rebaja</ion-label>
          <span slot="end">{{ formatMoney(-sale.discount) }}</span>
        </ion-item>
      </ion-list>
      <ion-button v-if="!sale.voided && session.can('sales.void')" expand="block" fill="clear" color="danger" :disabled="loading" @click="cancel">
        <ion-icon slot="start" :icon="closeCircleOutline" aria-hidden="true" />
        Anular venta
      </ion-button>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { beerOutline, closeCircleOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useSubmit } from '@/composables/useSubmit';
import { formatDateTime, formatMoney } from '@/models/format';
import { plural } from '@/models/Product';
import { SALE_METHODS } from '@/models/Sale';
import { getSale, voidSale, type SaleDetail } from '@/services/sales';
import { useSessionStore } from '@/stores/session';
import { METHOD_ICONS } from '@/theme/icons';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const id = String(useRoute().params.id);
const sale = ref<SaleDetail | null>(null);
const notFound = ref(false);

async function fetchSale() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  sale.value = await getSale(businessId, id);
  notFound.value = !sale.value;
}
const load = () => submit(fetchSale);

async function cancel() {
  const debt = sale.value?.method === 'credit' ? ' y se quita la deuda del cliente' : '';
  const accepted = await confirmAction('¿Anular esta venta?',
    `Las cervezas vuelven al inventario (salvo que ya lo hayas contado después)${debt}. Queda en la lista como anulada.`, 'Anular');
  if (accepted) await submit(async () => { await voidSale(id); await fetchSale(); });
}

onIonViewWillEnter(load);
</script>

<style scoped>
.head {
  display: flex;
  align-items: center;
}

.head strong {
  color: var(--ion-text-color, #000);
}

p.info + .head {
  margin-top: 16px;
}
</style>
