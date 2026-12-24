// Carga el cliente de la página (/clientes/:id) cada vez que se entra a ella.

import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { onIonViewWillEnter } from '@ionic/vue';
import type { CustomerAccount } from '@/models/Customer';
import { listCustomers } from '@/services/customers';
import { useSessionStore } from '@/stores/session';
import { useSubmit } from './useSubmit';

export function useCustomer(alsoLoad?: (businessId: string, id: string) => Promise<void>) {
  const session = useSessionStore();
  const { loading, error, submit } = useSubmit();
  const id = String(useRoute().params.id);
  const customer = ref<CustomerAccount | null>(null);
  const notFound = ref(false);

  async function fetchAll() {
    const businessId = session.member?.businessId;
    if (!businessId) return;
    const [customers] = await Promise.all([listCustomers(businessId), alsoLoad?.(businessId, id)]);
    customer.value = customers.find((c) => c.id === id) ?? null;
    notFound.value = !customer.value;
  }
  const load = () => submit(fetchAll);

  onIonViewWillEnter(load);
  return { id, session, customer, notFound, loading, error, submit, fetchAll, load };
}
