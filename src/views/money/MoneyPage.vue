<!-- Dinero: cuánto debería haber, y qué entró y salió -->
<template>
  <SubPage title="Dinero" back="/mas">
    <PendingUploads />
    <ion-spinner v-if="loading && !balance" aria-label="Cargando" />
    <FormMessage :text="error" />
    <ion-button v-if="error" expand="block" fill="outline" @click="load">Reintentar</ion-button>

    <template v-if="balance">
      <div class="stack">
        <div class="panel">
          <p>Debería haber en total</p>
          <p class="figure">{{ formatMoney(balance.cash + balance.transfer) }}</p>
          <dl>
            <div v-for="m in (['cash', 'transfer'] as const)" :key="m">
              <IconTile :icon="METHOD_ICONS[m]" />
              <span><dt>{{ METHODS[m] }}</dt><dd>{{ formatMoney(balance[m]) }}</dd></span>
            </div>
          </dl>
        </div>
        <FormMessage v-if="balance.cash < 0 || balance.transfer < 0" kind="info"
          text="Da menos de cero porque falta anotar dinero que ya tenías. Anótalo con “Meter plata”." />
        <div class="actions">
          <ion-button expand="block" router-link="/dinero/sacar">
            <ion-icon slot="start" :icon="arrowUpCircleOutline" aria-hidden="true" />
            Sacar plata
          </ion-button>
          <ion-button expand="block" fill="outline" router-link="/dinero/meter">
            <ion-icon slot="start" :icon="arrowDownCircleOutline" aria-hidden="true" />
            Meter plata
          </ion-button>
        </div>
      </div>

      <ion-list inset>
        <ion-list-header><ion-label>Qué entró y salió</ion-label></ion-list-header>
        <ion-item v-for="e in entries" :key="e.id">
          <IconTile slot="start" :icon="iconOf(e)" />
          <ion-label class="ion-text-wrap">
            <h2>{{ describeEntry(e) }}</h2>
            <p>{{ [METHODS[e.method], formatDateTime(e.happenedAt), e.createdBy].filter(Boolean).join(' · ') }}</p>
          </ion-label>
          <div slot="end" class="end">
            <strong>{{ e.amount > 0 ? '+' : '' }}{{ formatMoney(e.amount) }}</strong>
            <ion-button v-if="e.kind === 'manual'" fill="clear" size="small" color="danger" :disabled="loading"
              :aria-label="`Anular ${describeEntry(e)}`" @click="cancel(e)">
              Anular
            </ion-button>
          </div>
        </ion-item>
        <ion-item v-if="!entries.length"><ion-label>Todavía no hay movimientos.</ion-label></ion-item>
      </ion-list>
    </template>
  </SubPage>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { IonButton, IonIcon, IonItem, IonLabel, IonList, IonListHeader, IonSpinner, onIonViewWillEnter } from '@ionic/vue';
import { arrowDownCircleOutline, arrowUpCircleOutline, cartOutline, peopleOutline, receiptOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import IconTile from '@/components/IconTile.vue';
import PendingUploads from '@/components/PendingUploads.vue';
import SubPage from '@/components/SubPage.vue';
import { confirmAction } from '@/composables/useConfirm';
import { useSubmit } from '@/composables/useSubmit';
import { METHODS } from '@/models/Customer';
import { formatDateTime, formatMoney } from '@/models/format';
import { describeEntry, type MoneyBalance, type MoneyEntry } from '@/models/Money';
import { getBalance, listMoney, voidMoney } from '@/services/money';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';
import { METHOD_ICONS } from '@/theme/icons';

const session = useSessionStore();
const outbox = useOutboxStore();
const { loading, error, submit } = useSubmit();
const balance = ref<MoneyBalance | null>(null);
const entries = ref<MoneyEntry[]>([]);

const iconOf = (e: MoneyEntry) => ({
  sale: receiptOutline, payment: peopleOutline, purchase: cartOutline,
  manual: e.amount > 0 ? arrowDownCircleOutline : arrowUpCircleOutline,
}[e.kind]);

async function fetchAll() {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  [balance.value, entries.value] = await Promise.all([getBalance(businessId), listMoney(businessId)]);
}
const load = () => submit(fetchAll);

async function cancel(entry: MoneyEntry) {
  const accepted = await confirmAction('¿Anular este movimiento?',
    `${describeEntry(entry)}, ${formatMoney(Math.abs(entry.amount))}. Dejará de contar en el dinero.`, 'Anular');
  if (accepted) await submit(async () => { await voidMoney(entry.id); await fetchAll(); });
}

// Una venta que estaba por subir ya cuenta en el saldo
watch(() => outbox.items.length, load);
onIonViewWillEnter(load);
</script>

<style scoped>
dl {
  display: grid;
  gap: 8px;
  margin: 12px 0 0;
  grid-template-columns: 1fr 1fr;
}

dl div {
  display: flex;
  align-items: center;
  min-width: 0;
}

dt {
  color: var(--app-muted);
  font-size: 0.85rem;
}

dd {
  margin: 0;
  font-weight: 700;
}

.actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.end {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-block: 8px;
}
</style>
