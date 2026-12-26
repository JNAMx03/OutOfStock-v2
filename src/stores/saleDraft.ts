// La venta que se está armando. Vive aquí y no en la página, para que siga
// igual si se cambia de sección con el menú de abajo y se vuelve a Vender.

import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import type { CustomerAccount, PaymentMethod } from '@/models/Customer';
import type { SaleMethod } from '@/models/Sale';
import { useSessionStore } from './session';

export const useSaleDraftStore = defineStore('saleDraft', () => {
  const session = useSessionStore();
  const saleId = ref('');
  const newCustomerId = ref('');
  /** Cuántos de cada presentación */
  const quantities = ref<Record<string, number>>({});
  const picked = ref<CustomerAccount | null>(null);
  const newName = ref('');
  const method = ref<SaleMethod>('cash');
  const received = ref<number | null>(null);
  const paid = ref<number | null>(null);
  const paidMethod = ref<PaymentMethod>('cash');
  const discount = ref<number | null>(null);
  const showDiscount = ref(false);

  const started = computed(() => Object.values(quantities.value).some((n) => n > 0) || !!picked.value || !!newName.value.trim());

  function reset(): void {
    saleId.value = crypto.randomUUID();
    newCustomerId.value = crypto.randomUUID();
    quantities.value = {};
    picked.value = null;
    newName.value = '';
    method.value = 'cash';
    received.value = null;
    paid.value = null;
    paidMethod.value = 'cash';
    discount.value = null;
    showDiscount.value = false;
  }

  reset();
  // Quien entra después no hereda la venta de otra persona
  watch(() => session.user?.id, reset, { flush: 'sync' });

  return {
    saleId, newCustomerId, quantities, picked, newName, method, received, paid, paidMethod, discount, showDiscount, started, reset,
  };
});
