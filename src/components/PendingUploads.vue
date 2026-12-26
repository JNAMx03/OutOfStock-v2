<!-- Aviso de lo guardado en el celular que falta por subir -->
<template>
  <div v-if="outbox.items.length" class="pending">
    <template v-if="outbox.waiting.length">
      <FormMessage kind="info" :text="`Por subir: ${describePending(outbox.waiting)}. Se sube solo cuando haya internet.`" />
      <ion-list v-if="detail && waitingSales.length" inset>
        <ion-item v-for="s in waitingSales" :key="s.id">
          <ion-label>
            <h2>{{ s.customerName }}</h2>
            <p>{{ SALE_METHODS[s.sale.method] }} · {{ when(s) }} · Por subir</p>
          </ion-label>
          <span slot="end">{{ formatMoney(saleTotal(s.sale)) }}</span>
        </ion-item>
      </ion-list>
    </template>
    <div v-for="p in outbox.rejected" :key="p.id" class="rejected" role="alert">
      <p>
        <strong>No se pudo subir {{ isSale(p) ? 'la venta' : `el ${pendingKind(p)}` }} de {{ p.customerName }}</strong>
        ({{ formatMoney(pendingAmount(p)) }}, {{ when(p) }})
      </p>
      <p v-if="isSale(p)">{{ p.sale.lines.map((l) => `${l.quantity} ${l.presentation.toLowerCase()} ${l.productName}`).join(', ') }}</p>
      <p>{{ p.error }}</p>
      <template v-if="!isSale(p)">
        <p v-if="p.error === ALREADY_PAID">Puede que ya lo hayan anotado en otro celular. Mira su cuenta: si ya está, borra este.</p>
        <ion-button fill="outline" size="small" :router-link="`/clientes/${p.entry.customerId}`">Ver su cuenta</ion-button>
      </template>
      <ion-button fill="outline" size="small" :disabled="loading" @click="submit(() => outbox.retry(p))">Reintentar</ion-button>
      <ion-button fill="clear" size="small" color="danger" :disabled="loading" @click="discard(p)">Borrar</ion-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { IonButton, IonItem, IonLabel, IonList } from '@ionic/vue';
import FormMessage from './FormMessage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useSubmit } from '@/composables/useSubmit';
import { errorMessage } from '@/models/errors';
import { formatDateTime, formatMoney } from '@/models/format';
import { describePending, isSale, pendingAmount, pendingKind, saleTotal, type Pending } from '@/models/Pending';
import { SALE_METHODS } from '@/models/Sale';
import { useOutboxStore } from '@/stores/outbox';

/** detail: además muestra la lista de ventas */
defineProps<{ detail?: boolean }>();

const ALREADY_PAID = errorMessage({ message: 'abono_mayor' });
const outbox = useOutboxStore();
const { loading, submit } = useSubmit();
const waitingSales = computed(() => outbox.waiting.filter(isSale).reverse());
const when = (p: Pending) => formatDateTime(new Date(p.soldAt).toISOString());

async function discard(p: Pending) {
  const accepted = await confirmAction(isSale(p) ? '¿Borrar esta venta?' : `¿Borrar este ${pendingKind(p)}?`,
    isSale(p) ? 'No quedará en ninguna parte: ni en el inventario ni en la deuda del cliente. No se puede deshacer.'
      : 'No quedará en la cuenta del cliente. No se puede deshacer.', 'Borrar');
  if (accepted) await submit(() => outbox.discard(p));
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

.rejected ion-button + ion-button {
  margin-inline-start: 8px;
}
</style>
