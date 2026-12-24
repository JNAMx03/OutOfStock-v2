// Carga el producto de la página (/inventario/:id) cada vez que se entra a ella.

import { ref } from 'vue';
import { useRoute } from 'vue-router';
import { onIonViewWillEnter } from '@ionic/vue';
import type { StockedProduct } from '@/models/Product';
import { listProducts } from '@/services/inventory';
import { useSessionStore } from '@/stores/session';
import { useSubmit } from './useSubmit';

export function useProduct(alsoLoad?: (businessId: string, id: string) => Promise<void>) {
  const session = useSessionStore();
  const { loading, error, submit } = useSubmit();
  const id = String(useRoute().params.id);
  const product = ref<StockedProduct | null>(null);
  const notFound = ref(false);

  const load = () => submit(async () => {
    const businessId = session.member?.businessId;
    if (!businessId) return;
    const [products] = await Promise.all([listProducts(businessId), alsoLoad?.(businessId, id)]);
    product.value = products.find((p) => p.id === id) ?? null;
    notFound.value = !product.value;
  });

  onIonViewWillEnter(load);
  return { id, session, product, notFound, loading, error, submit, load };
}
