<!-- Últimas compras, con opción de anular una mal registrada -->
<template>
  <SubPage title="Compras" back="/mas">
    <ion-button v-if="session.can('purchases.create')" expand="block" router-link="/compras/nueva">
      <ion-icon slot="start" :icon="cartOutline" aria-hidden="true" />
      Registrar compra
    </ion-button>
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>
    <ion-spinner v-if="loading && !loaded" aria-label="Cargando" />
    <p v-if="loaded && !purchases.length">Todavía no hay compras.</p>
    <ion-list v-if="purchases.length" inset>
      <ion-item v-for="p in purchases" :key="p.id">
        <IconTile slot="start" :icon="cartOutline" />
        <ion-label class="ion-text-wrap">
          <h2>{{ formatDateTime(p.createdAt) }}{{ p.voided ? ' · Anulada' : '' }}</h2>
          <p v-for="l in p.lines" :key="l.productId">
            {{ name(l.productId) }}: {{ units(l) }}{{ l.total === null ? '' : ` · ${formatMoney(l.total)}` }}
          </p>
          <p>{{ [p.supplier, p.createdBy].filter(Boolean).join(' · ') }}</p>
        </ion-label>
        <ion-button v-if="!p.voided && session.can('purchases.create')" slot="end" fill="clear" color="danger" :disabled="loading"
                    :aria-label="`Anular la compra del ${formatDateTime(p.createdAt)}`" @click="cancel(p)">
          Anular
        </ion-button>
      </ion-item>
    </ion-list>
  </SubPage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { cartOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useSubmit } from '@/composables/useSubmit';
import { formatDateTime, formatMoney } from '@/models/format';
import { describeUnits, type StockedProduct } from '@/models/Product';
import { listProducts, listPurchases, voidPurchase, type Purchase, type PurchaseLine } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const purchases = ref<Purchase[]>([]);
const products = ref<StockedProduct[]>([]);
const loaded = ref(false);

const find = (id: string) => products.value.find((p) => p.id === id);
const name = (id: string) => find(id)?.name ?? 'Producto';
const units = (l: PurchaseLine) => describeUnits(l.units, find(l.productId)?.presentations ?? []);

async function fetchAll() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  [products.value, purchases.value] = await Promise.all([listProducts(businessId), listPurchases(businessId)]);
  loaded.value = true;
}
const load = () => submit(fetchAll);

async function cancel(purchase: Purchase) {
  const accepted = await confirmAction('¿Anular esta compra?',
    'Se descuentan esas unidades (salvo que ya hayas contado después) y se recalcula el costo. Queda en el historial como anulada.', 'Anular');
  if (accepted) await submit(async () => { await voidPurchase(purchase.id); await fetchAll(); });
}

onIonViewWillEnter(load);
</script>
