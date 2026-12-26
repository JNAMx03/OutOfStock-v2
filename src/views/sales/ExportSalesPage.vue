<!-- Descargar las ventas de un mes para abrirlas en Excel -->
<template>
  <SubPage title="Descargar ventas" back="/ventas">
    <div class="stack">
      <p>Escoge el mes. Se descarga un archivo que abre en Excel.</p>
      <PeriodNav v-model="back" :label="range.label" :disabled="loading" />
      <PendingUploads />
      <ion-button expand="block" :disabled="loading" @click="download">
        <ion-icon slot="start" :icon="downloadOutline" aria-hidden="true" />
        {{ loading ? 'Preparando…' : 'Descargar' }}
      </ion-button>
      <FormMessage :text="error" />
      <p role="status">{{ status }}</p>
    </div>
  </SubPage>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { IonButton, IonIcon } from '@ionic/vue';
import { downloadOutline } from 'ionicons/icons';
import FormMessage from '@/components/FormMessage.vue';
import PendingUploads from '@/components/PendingUploads.vue';
import PeriodNav from '@/components/PeriodNav.vue';
import SubPage from '@/components/SubPage.vue';
import { useSubmit } from '@/composables/useSubmit';
import { periodRange } from '@/models/Profit';
import { salesCsv } from '@/models/salesCsv';
import { listSalesBetween } from '@/services/sales';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { loading, error, submit } = useSubmit();
const back = ref(0);
const status = ref('');
const range = computed(() => periodRange('month', back.value));

watch(back, () => { status.value = ''; });

const download = () => submit(async () => {
  const businessId = session.member?.businessId;
  if (!businessId) return;
  status.value = '';
  const { from, to } = periodRange('month', back.value);
  const sales = await listSalesBetween(businessId, from, to);
  if (!sales.length) {
    status.value = 'No hay ventas en ese mes.';
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([salesCsv(sales)], { type: 'text/csv;charset=utf-8' }));
  link.download = `ventas-${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}.csv`;
  link.click();
  // Se libera después: algunos celulares tardan en empezar a guardarlo
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  status.value = `Listo: ${sales.length === 1 ? '1 venta' : `${sales.length} ventas`} en ${link.download}. Búscalo en tus descargas.`;
});
</script>

<style scoped>
p {
  margin: 0;
}
</style>
