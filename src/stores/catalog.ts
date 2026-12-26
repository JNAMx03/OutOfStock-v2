// Productos y clientes: lo último descargado o, sin internet, la copia del celular.
// Siempre con lo que falta por subir ya sumado o restado.

import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { readCatalog, writeCatalog, type Catalog } from '@/db/database';
import { errorMessage } from '@/models/errors';
import { formatDateTime } from '@/models/format';
import { withPendingCustomers, withPendingStock } from '@/models/Pending';
import { listCustomers } from '@/services/customers';
import { listProducts } from '@/services/inventory';
import { useOutboxStore } from './outbox';
import { useSessionStore } from './session';

const SLOW_MS = 2_000;

export const useCatalogStore = defineStore('catalog', () => {
  const session = useSessionStore();
  const outbox = useOutboxStore();
  const copy = ref<Catalog | null>(null);
  const downloading = ref(false);
  /** Por qué falló la última descarga */
  const error = ref('');

  const loaded = computed(() => copy.value !== null);
  const products = computed(() => withPendingStock(copy.value?.products ?? [], outbox.sales));
  const customers = computed(() => withPendingCustomers(copy.value?.customers ?? [], outbox.items));
  /** Con mala señal una descarga puede tardar mucho en darse por vencida */
  const slow = ref(false);
  /** De cuándo son los datos, si no se han podido traer los de ahora */
  const notice = computed(() => {
    if (!copy.value || !(error.value || slow.value)) return '';
    return `${error.value ? 'Sin conexión' : 'Hay poca señal'}. Datos de ${formatDateTime(new Date(copy.value.savedAt).toISOString())}.`;
  });

  let last = 0;

  /** Muestra enseguida la copia del celular y por detrás trae lo nuevo */
  async function load(): Promise<void> {
    const userId = session.user?.id;
    const businessId = session.member?.businessId;
    if (!userId || !businessId) return;
    const download = ++last;
    const current = () => download === last && session.user?.id === userId;
    downloading.value = true;
    const timer = window.setTimeout(() => { if (current()) slow.value = true; }, SLOW_MS);
    try {
      // La del celular puede ir más adelante que la de pantalla: ya incluye lo que acaba de subir
      const saved = await readCatalog(userId).catch(() => undefined);
      if (!current()) return;
      if (saved && saved.savedAt >= (copy.value?.savedAt ?? 0)) copy.value = saved;
      // Sin señal ni se intenta: así el aviso sale de una vez
      if (!navigator.onLine) throw new TypeError('Failed to fetch');
      const [allProducts, allCustomers] = await Promise.all([listProducts(businessId), listCustomers(businessId)]);
      if (!current()) return;
      // Los costos no hacen falta para vender: no se dejan en el celular
      copy.value = {
        products: allProducts.map((p) => ({ ...p, averageCost: null })), customers: allCustomers, savedAt: Date.now(),
      };
      error.value = '';
      await writeCatalog(userId, copy.value).catch((e: unknown) => console.warn('No se guardó la copia', e));
    } catch (e) {
      console.warn(e);
      if (current()) error.value = errorMessage(e);
    } finally {
      window.clearTimeout(timer);
      if (download === last) {
        downloading.value = false;
        slow.value = false;
      }
    }
  }

  /** true si ya está en la base, y no solo en una venta por subir */
  const isUploaded = (customerId: string) => !!copy.value?.customers.some((c) => c.id === customerId);

  // Quien entra después no ve los datos de otra persona
  watch(() => session.user?.id, () => {
    last++;
    copy.value = null;
    error.value = '';
    downloading.value = false;
    slow.value = false;
  }, { flush: 'sync' });
  // Al subir algo o volver la conexión, ponerse al día
  watch(() => outbox.items.length, (now, before) => { if (now < before && loaded.value) void load(); });
  window.addEventListener('online', () => { if (loaded.value) void load(); });

  return { loaded, downloading, error, notice, products, customers, isUploaded, load };
});
