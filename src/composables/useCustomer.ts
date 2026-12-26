// El cliente de la página (/clientes/:id), con lo que falta por subir ya contado.
// Se pone al día cada vez que se entra a ella; sin internet usa la copia del celular.

import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { onIonViewWillEnter } from '@ionic/vue';
import { useCatalogStore } from '@/stores/catalog';

export function useCustomer() {
  const catalog = useCatalogStore();
  const id = String(useRoute().params.id);
  const customer = computed(() => catalog.customers.find((c) => c.id === id) ?? null);
  const notFound = computed(() => catalog.loaded && !catalog.downloading && !customer.value);

  onIonViewWillEnter(catalog.load);
  return { id, catalog, customer, notFound };
}
