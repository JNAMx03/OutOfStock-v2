<!-- Cuenta de un cliente: cuánto debe y su historial de fiados y abonos -->
<template>
  <SubPage :title="customer?.name ?? 'Cliente'" back="/clientes">
    <PendingUploads />
    <FormMessage v-if="catalog.notice" kind="info" class="note" :text="catalog.notice" />
    <ion-spinner v-if="catalog.downloading && !catalog.loaded" aria-label="Cargando" />
    <p v-if="notFound">Ese cliente no existe.</p>
    <FormMessage :text="error || (catalog.loaded ? '' : catalog.error)" />
    <ion-button v-if="error || (catalog.error && !catalog.loaded)" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="customer">
      <div class="stack">
        <div class="panel">
          <p>{{ customer.balance > 0 ? 'Debe' : 'Está al día' }}</p>
          <p class="figure">{{ formatMoney(Math.max(0, customer.balance)) }}</p>
          <p v-if="isOverdue(customer) && customer.owingSince" class="overdue">No paga {{ formatDaysAgo(customer.owingSince) }}</p>
          <p v-if="customer.note">{{ customer.note }}</p>
        </div>
        <ion-button v-if="customer.balance > 0" expand="block" :router-link="`/clientes/${id}/abono`">
          <ion-icon slot="start" :icon="cashOutline" aria-hidden="true" />
          Recibir abono
        </ion-button>
        <ion-button v-if="customer.active" expand="block" fill="outline" :router-link="`/clientes/${id}/fiado`">
          <ion-icon slot="start" :icon="bookOutline" aria-hidden="true" />
          Anotar fiado
        </ion-button>
        <div class="actions">
          <ion-button v-if="customer.phone" fill="clear" :href="`tel:${customer.phone.replace(/[^\d+]/g, '')}`">
            <ion-icon slot="start" :icon="callOutline" aria-hidden="true" />
            {{ customer.phone }}
          </ion-button>
          <ion-button fill="clear" :router-link="`/clientes/${id}/editar`">
            <ion-icon slot="start" :icon="createOutline" aria-hidden="true" />
            Editar datos
          </ion-button>
        </div>
      </div>

      <ion-list inset>
        <ion-list-header><ion-label>Historial</ion-label></ion-list-header>
        <ion-item v-for="p in waiting" :key="p.id">
          <IconTile slot="start" :icon="ICONS[debtChange(p) > 0 ? 'debt' : 'payment']" />
          <ion-label class="ion-text-wrap">
            <h2>{{ LABELS[debtChange(p) > 0 ? 'debt' : 'payment'] }}</h2>
            <p>{{ formatDateTime(new Date(p.soldAt).toISOString()) }} · Por subir</p>
          </ion-label>
          <strong slot="end">{{ debtChange(p) > 0 ? '+' : '' }}{{ formatMoney(debtChange(p)) }}</strong>
        </ion-item>
        <ion-item v-for="e in entries" :key="e.id">
          <IconTile slot="start" :icon="ICONS[e.type]" />
          <ion-label class="ion-text-wrap">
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
        <ion-item v-if="historyOffline"><ion-label class="ion-text-wrap">Lo demás del historial se ve cuando haya internet.</ion-label></ion-item>
        <ion-item v-else-if="historyLoaded && !entries.length && !waiting.length"><ion-label>Sin fiados ni abonos.</ion-label></ion-item>
      </ion-list>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { bookOutline, callOutline, cashOutline, closeCircleOutline, createOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import PendingUploads from '@/components/PendingUploads.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useCustomer } from '@/composables/useCustomer';
import { useSubmit } from '@/composables/useSubmit';
import { isOverdue, METHODS } from '@/models/Customer';
import { isNetworkError } from '@/models/errors';
import { formatDateTime, formatDaysAgo, formatMoney } from '@/models/format';
import { debtChange, pendingOf } from '@/models/Pending';
import { listLedger, voidEntry, type LedgerEntry } from '@/services/customers';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

const LABELS: Record<LedgerEntry['type'], string> = { debt: 'Fiado', payment: 'Abono', void: 'Anulación' };
const ICONS: Record<LedgerEntry['type'], string> = { debt: bookOutline, payment: cashOutline, void: closeCircleOutline };

const session = useSessionStore();
const outbox = useOutboxStore();
const { id, catalog, customer, notFound } = useCustomer();
const { loading, error, submit } = useSubmit();
const entries = ref<LedgerEntry[]>([]);
const historyLoaded = ref(false);
const historyOffline = ref(false);
const waiting = computed(() => pendingOf(outbox.items, id));
const canVoid = computed(() => session.can('sales.void'));

async function fetchHistory() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  try {
    entries.value = await listLedger(businessId, id);
    historyLoaded.value = true;
    historyOffline.value = false;
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    historyOffline.value = true;
  }
}
const loadHistory = () => submit(fetchHistory);
const load = () => Promise.all([catalog.load(), loadHistory()]);

async function cancel(entry: LedgerEntry) {
  const accepted = await confirmAction(`¿Anular este ${LABELS[entry.type].toLowerCase()}?`,
    `Se corrige lo que debe ${customer.value?.name}. Queda en el historial como anulado.`, 'Anular');
  if (accepted) await submit(async () => { await voidEntry(crypto.randomUUID(), entry.id); await Promise.all([fetchHistory(), catalog.load()]); });
}

onIonViewWillEnter(loadHistory);
// Lo que acaba de subir ya sale en el historial
watch(() => outbox.items.length, loadHistory);
</script>

<style scoped>
.note {
  margin-bottom: 16px;
}

.panel .overdue {
  color: var(--ion-color-danger);
  font-weight: 700;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
}

.end {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-block: 8px;
}
</style>
