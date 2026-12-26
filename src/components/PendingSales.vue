<!-- Aviso de ventas guardadas en el celular que faltan por subir -->
<template>
  <div v-if="outbox.sales.length" class="pending">
    <template v-if="outbox.waiting.length">
      <FormMessage kind="info" :text="`${count(outbox.waiting.length)} por subir. Se suben solas cuando haya internet.`" />
      <ion-list v-if="detail" inset>
        <ion-item v-for="s in [...outbox.waiting].reverse()" :key="s.id">
          <ion-label>
            <h2>{{ s.customerName }}</h2>
            <p>{{ SALE_METHODS[s.sale.method] }} · {{ when(s) }} · Por subir</p>
          </ion-label>
          <span slot="end">{{ formatMoney(saleTotal(s.sale)) }}</span>
        </ion-item>
      </ion-list>
    </template>
    <div v-for="s in outbox.rejected" :key="s.id" class="rejected" role="alert">
      <p><strong>No se pudo subir la venta de {{ s.customerName }}</strong> ({{ formatMoney(saleTotal(s.sale)) }}, {{ when(s) }})</p>
      <p>{{ s.sale.lines.map((l) => `${l.quantity} ${l.presentation.toLowerCase()} ${l.productName}`).join(', ') }}</p>
      <p>{{ s.error }}</p>
      <ion-button fill="outline" size="small" :disabled="loading" @click="submit(() => outbox.retry(s))">Reintentar</ion-button>
      <ion-button fill="clear" size="small" color="danger" :disabled="loading" @click="discard(s)">Borrar</ion-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IonButton, IonItem, IonLabel, IonList } from '@ionic/vue';
import FormMessage from './FormMessage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useSubmit } from '@/composables/useSubmit';
import { formatDateTime, formatMoney } from '@/models/format';
import { saleTotal, type PendingSale } from '@/models/PendingSale';
import { SALE_METHODS } from '@/models/Sale';
import { useOutboxStore } from '@/stores/outbox';

defineProps<{ detail?: boolean }>();

const outbox = useOutboxStore();
const { loading, submit } = useSubmit();
const count = (n: number) => (n === 1 ? '1 venta' : `${n} ventas`);
const when = (s: PendingSale) => formatDateTime(new Date(s.soldAt).toISOString());

async function discard(sale: PendingSale) {
  const accepted = await confirmAction('¿Borrar esta venta?',
    'No quedará en ninguna parte: ni en el inventario ni en la deuda del cliente. No se puede deshacer.', 'Borrar');
  if (accepted) await submit(() => outbox.discard(sale));
}
</script>

<style scoped>
.pending {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.rejected {
  padding: 12px;
  border-radius: 8px;
  background: rgba(var(--ion-color-danger-rgb), 0.15);
}

.rejected p {
  margin: 0 0 4px;
}
</style>
