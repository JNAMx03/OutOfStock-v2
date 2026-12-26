// La copia de productos y clientes que se ve con o sin internet (src/stores/catalog.ts)
import 'fake-indexeddb/auto';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, expect, test, vi } from 'vitest';
import { clearCatalogs } from '@/db/database';
import type { CustomerAccount } from '@/models/Customer';
import { listCustomers } from '@/services/customers';
import { listProducts } from '@/services/inventory';
import { useCatalogStore } from '@/stores/catalog';
import { useSessionStore } from '@/stores/session';

vi.mock('@/services/auth');
vi.mock('@/services/sales');
vi.mock('@/services/customers');
vi.mock('@/services/inventory');
const clientes = vi.mocked(listCustomers);

const cliente = (balance: number): CustomerAccount => ({
  id: 'c', name: 'Carlos', phone: '', note: '', active: true, balance, lastPaymentAt: null, lastMovementAt: null,
});
function entrar(userId: string) {
  const session = useSessionStore();
  session.user = { id: userId, email: '', displayName: '', signup: null, mustChangePassword: false };
  session.member = {
    id: 'm', userId, businessId: 'b', businessName: 'N', role: 'owner', displayName: 'X', permissions: [], active: true,
  };
}
const reabrir = (userId = 'ana') => { setActivePinia(createPinia()); entrar(userId); return useCatalogStore(); };

let internet = true;
beforeEach(async () => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => internet);
  internet = true;
  vi.mocked(listProducts).mockResolvedValue([]);
  clientes.mockResolvedValue([cliente(5000)]);
  await clearCatalogs();
});

test('sin internet muestra la última copia y avisa de cuándo es', async () => {
  await reabrir().load();
  internet = false;
  const catalog = reabrir();
  await catalog.load();
  expect(catalog.customers[0]?.balance).toBe(5000);
  expect(catalog.notice).toContain('Sin conexión. Datos de');

  internet = true;
  clientes.mockResolvedValue([cliente(1000)]);
  await catalog.load();
  expect(catalog.customers[0]?.balance).toBe(1000);
  expect(catalog.notice).toBe('');
});

test('sin copia ni internet lo dice, sin inventar una lista vacía', async () => {
  internet = false;
  const catalog = reabrir();
  await catalog.load();
  expect(catalog.loaded).toBe(false);
  expect(catalog.error).toContain('conexión');
});

test('una descarga vieja no pisa a la nueva, y otra persona no ve la copia ajena', async () => {
  const catalog = reabrir();
  let responder: (list: CustomerAccount[]) => void = () => undefined;
  clientes.mockImplementationOnce(() => new Promise((r) => { responder = r; }));
  const lenta = catalog.load();
  await vi.waitFor(() => expect(clientes).toHaveBeenCalledTimes(1));
  clientes.mockResolvedValue([cliente(0)]);
  await catalog.load();
  responder([cliente(9999)]);
  await lenta;
  expect(catalog.customers[0]?.balance).toBe(0);

  internet = false;
  entrar('laura');
  await catalog.load();
  expect(catalog.loaded).toBe(false);
});
