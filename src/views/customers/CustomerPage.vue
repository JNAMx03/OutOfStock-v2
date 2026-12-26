<!-- Cuenta de un cliente: cuánto debe y su historial de fiados y abonos -->
<template>
  <SubPage :title="customer?.name ?? 'Cliente'" back="/clientes">
    <ion-spinner v-if="loading && !customer" aria-label="Cargando" />
    <p v-if="notFound">Ese cliente no existe.</p>
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="customer">
      <p class="balance">{{ customer.balance > 0 ? `Debe ${formatMoney(customer.balance)}` : 'Está al día' }}</p>
      <p v-if="isOverdue(customer) && customer.owingSince">No paga {{ formatDaysAgo(customer.owingSince) }}.</p>
      <p v-if="customer.phone"><a :href="`tel:${customer.phone.replace(/[^\d+]/g, '')}`">{{ customer.phone }}</a></p>
      <p v-if="customer.note">{{ customer.note }}</p>

      <ion-button v-if="customer.balance > 0" expand="block" :router-link="`/clientes/${id}/abono`">Recibir abono</ion-button>
      <ion-button v-if="customer.active" expand="block" fill="outline" :router-link="`/clientes/${id}/fiado`">Anotar fiado</ion-button>
      <ion-button expand="block" fill="clear" :router-link="`/clientes/${id}/editar`">Editar datos</ion-button>

      <ion-list inset>
        <ion-list-header><ion-label>Historial</ion-label></ion-list-header>
        <ion-item v-for="e in entries" :key="e.id">
          <ion-label>
            <h2>{{ LABELS[e.type] }}{{ e.voided ? ' (anulado)' : '' }}</h2>
            <p v-if="e.method || e.note">{{ [e.method && METHODS[e.method], e.note].filter(Boolean).join(' · ') }}</p>
            <p>{{ [formatDateTime(e.createdAt), e.createdBy].filter(Boolean).join(' · ') }}</p>
          </ion-label>
          <div slot="end" class="end">
            <strong>{{ e.amount > 0 ? '+' : '' }}{{ formatMoney(e.amount) }}</strong>
            <ion-button v-if="e.type === 'debt' && e.saleId" fill="clear" size="small" :router-link="`/ventas/${e.saleId}`">Ver venta</ion-button>
            <ion-button v-else-if="canVoid && e.type !== 'void' && !e.voided" fill="clear" size="small" color="danger"
              :disabled="loading" :aria-label="`Anular ${LABELS[e.type].toLowerCase()} de ${formatMoney(Math.abs(e.amount))}`"
              @click="cancel(e)">
              Anular
            </ion-button>
          </div>
        </ion-item>
        <ion-item v-if="!entries.length"><ion-label>Sin fiados ni abonos.</ion-label></ion-item>
      </ion-list>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { IonButton, IonItem, IonLabel, IonList, IonListHeader, IonSpinner } from '@ionic/vue';
import FormMessage from '@/components/FormMessage.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useCustomer } from '@/composables/useCustomer';
import { isOverdue, METHODS } from '@/models/Customer';
import { formatDateTime, formatDaysAgo, formatMoney } from '@/models/format';
import { listLedger, voidEntry, type LedgerEntry } from '@/services/customers';

const LABELS: Record<LedgerEntry['type'], string> = { debt: 'Fiado', payment: 'Abono', void: 'Anulación' };

const entries = ref<LedgerEntry[]>([]);
const { id, session, customer, notFound, loading, error, submit, fetchAll, load } = useCustomer(
  async (businessId, customerId) => { entries.value = await listLedger(businessId, customerId); },
);
const canVoid = computed(() => session.can('sales.void'));

async function cancel(entry: LedgerEntry) {
  const accepted = await confirmAction(`¿Anular este ${LABELS[entry.type].toLowerCase()}?`,
    `Se corrige lo que debe ${customer.value?.name}. Queda en el historial como anulado.`, 'Anular');
  if (accepted) await submit(async () => { await voidEntry(crypto.randomUUID(), entry.id); await fetchAll(); });
}
</script>

<style scoped>
.balance {
  margin: 8px 0;
  font-size: 1.5rem;
  font-weight: 700;
}

.end {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-block: 8px;
}
</style>
