// Ventas sin internet: guardar, subir y no perder nada (src/stores/outbox.ts y src/sync/)
import 'fake-indexeddb/auto';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearCatalogs, deletePending, listPending, readCatalog, writeCatalog } from '@/db/database';
import type { PendingEntry, PendingSale } from '@/models/Pending';
import { registerEntry } from '@/services/customers';
import { registerSale } from '@/services/sales';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

vi.mock('@/services/auth');
vi.mock('@/services/sales');
vi.mock('@/services/customers');
const subir = vi.mocked(registerSale);
const subirAbono = vi.mocked(registerEntry);
const sinRed = new TypeError('Failed to fetch');

const venta = (id: string, soldAt = Date.now(), userId = 'ana'): PendingSale => ({
  id, userId, businessId: 'b', customerName: 'Carlos', soldAt, error: '',
  sale: { id, customerId: 'c', newCustomerName: 'Carlos', method: 'cash', lines: [], discount: 0, paid: 0, paidMethod: 'cash' },
});
const abono = (id: string, soldAt = Date.now(), customerId = 'c'): PendingEntry => ({
  id, userId: 'ana', businessId: 'b', customerName: 'Carlos', soldAt, error: '',
  entry: { customerId, amount: 5000, method: 'cash', note: '' },
});
const enviadas = () => subir.mock.calls.map(([, sale]) => sale.id);

function entrar(userId: string) {
  const session = useSessionStore();
  session.user = { id: userId, email: '', displayName: '', signup: null, mustChangePassword: false };
  session.member = {
    id: 'm', userId, businessId: 'b', businessName: 'N', role: 'seller', displayName: 'X', permissions: ['sales.create'], active: true,
  };
  return session;
}
/** Como cerrar y abrir la app: se pierde la memoria, queda lo del celular */
const reabrir = (userId = 'ana') => { setActivePinia(createPinia()); entrar(userId); return useOutboxStore(); };

let internet = true;
beforeEach(async () => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => internet);
  internet = true;
  for (const u of ['ana', 'laura']) for (const s of await listPending(u)) await deletePending(s.id);
});

describe('ventas por subir', () => {
  test('sin internet queda en el celular, y sube al reabrir con señal', async () => {
    internet = false;
    const antes = reabrir();
    await antes.add(venta('v1'));
    await antes.flush();
    expect(subir).not.toHaveBeenCalled();
    expect(antes.waiting).toHaveLength(1);

    internet = true;
    const despues = reabrir();
    await despues.flush();
    expect(enviadas()).toEqual(['v1']);
    expect(despues.sales).toEqual([]);
    expect(await listPending('ana')).toEqual([]);
  });

  test('suben en orden y con el tiempo que esperaron', async () => {
    internet = false;
    const outbox = reabrir();
    await outbox.add(venta('nueva', Date.now() - 60_000));
    await outbox.add(venta('vieja', Date.now() - 3_600_000));
    internet = true;
    await outbox.flush();
    expect(enviadas()).toEqual(['vieja', 'nueva']);
    expect(subir.mock.calls[0]?.[2]).toBeGreaterThanOrEqual(3600);
  });

  test('si se corta a mitad, se detiene y reintenta con el mismo id', async () => {
    internet = false;
    const outbox = reabrir();
    await outbox.add(venta('v1', 1));
    await outbox.add(venta('v2', 2));
    internet = true;
    subir.mockRejectedValueOnce(sinRed);
    await outbox.flush();
    expect(enviadas()).toEqual(['v1']);
    expect(outbox.waiting).toHaveLength(2);
    await outbox.flush();
    expect(enviadas()).toEqual(['v1', 'v1', 'v2']);
    expect(outbox.sales).toEqual([]);
  });

  test('sesión vencida o servidor caído no cuentan como rechazo', async () => {
    const outbox = reabrir();
    for (const code of ['42501', 'PGRST301', '57014', '']) {
      subir.mockRejectedValueOnce({ code, message: 'x' });
      await outbox.add(venta('v1'));
      await outbox.flush();
      await outbox.flush();
      expect(outbox.rejected).toEqual([]);
    }
  });

  test('una rechazada no frena a las demás; se puede reintentar o borrar', async () => {
    internet = false;
    const outbox = reabrir();
    await outbox.add(venta('mala', 1));
    await outbox.add(venta('buena', 2));
    internet = true;
    const rechazo = { code: 'P0001', message: 'sin_permiso' };
    subir.mockRejectedValueOnce(rechazo);
    await outbox.flush();
    expect(outbox.sales.map((s) => s.id)).toEqual(['mala']);
    expect(outbox.rejected[0]?.error).toContain('permiso');

    subir.mockRejectedValueOnce(rechazo);
    await outbox.retry(outbox.rejected[0]!);
    expect(outbox.rejected).toHaveLength(1);
    await outbox.discard(outbox.rejected[0]!);
    expect(outbox.sales).toEqual([]);
  });

  test('no deja borrar una que quizá ya llegó', async () => {
    internet = false;
    const outbox = reabrir();
    await outbox.add(venta('v1'));
    await outbox.discard(outbox.waiting[0]!);
    expect(outbox.waiting).toHaveLength(1);
  });

  test('una venta hecha mientras se sube otra también sube, una sola vez', async () => {
    const outbox = reabrir();
    let responder = () => undefined as void;
    subir.mockImplementationOnce(() => new Promise<void>((r) => { responder = r; }));
    await outbox.add(venta('v1', 1));
    await vi.waitFor(() => expect(subir).toHaveBeenCalledTimes(1));
    await outbox.add(venta('v2', 2));
    responder();
    await outbox.flush();
    await vi.waitFor(() => expect(outbox.sales).toEqual([]));
    expect(enviadas()).toEqual(['v1', 'v2']);
  });

  test('otra persona en el mismo celular no ve ni sube las ventas ajenas', async () => {
    internet = false;
    await reabrir('ana').add(venta('v1'));
    internet = true;
    const laura = reabrir('laura');
    await laura.flush();
    expect(laura.sales).toEqual([]);
    expect(subir).not.toHaveBeenCalled();
    await reabrir('ana').flush();
    expect(enviadas()).toEqual(['v1']);
  });
});

describe('abonos y fiados por subir', () => {
  test('suben después de la venta de la que dependen, y con el tiempo que esperaron', async () => {
    internet = false;
    const outbox = reabrir();
    await outbox.add(abono('a1', Date.now() - 60_000));
    await outbox.add(venta('v1', Date.now() - 3_600_000));
    internet = true;
    // Si la venta no pudo subir por la señal, el abono espera
    subir.mockRejectedValueOnce(sinRed);
    await outbox.flush();
    expect(subirAbono).not.toHaveBeenCalled();
    await outbox.flush();
    expect(subirAbono.mock.calls).toEqual([['a1', 'c', 5000, 'cash', '', expect.any(Number)]]);
    expect(subirAbono.mock.calls[0]?.[5]).toBeGreaterThanOrEqual(60);
    expect(outbox.items).toEqual([]);
  });

  test('si otro celular ya cobró, queda avisado y no frena lo demás', async () => {
    const outbox = reabrir();
    subirAbono.mockRejectedValueOnce({ code: 'P0001', message: 'abono_mayor' });
    await outbox.add(abono('a1', 1));
    await outbox.add(venta('v1', 2));
    await outbox.flush();
    await vi.waitFor(() => expect(enviadas()).toEqual(['v1']));
    await outbox.flush();
    expect(outbox.rejected.map((p) => p.id)).toEqual(['a1']);
    expect(outbox.rejected[0]?.error).toContain('mayor');
  });

  test('al subir, la copia del celular queda con la deuda ya pagada', async () => {
    const cliente = { id: 'c', name: 'Carlos', phone: '', note: '', active: true, balance: 5000, lastPaymentAt: null, lastMovementAt: null };
    await writeCatalog('ana', { products: [], customers: [cliente], savedAt: 1 });
    const outbox = reabrir();
    await outbox.add(abono('a1'));
    await outbox.flush();
    expect(outbox.items).toEqual([]);
    expect((await readCatalog('ana'))?.customers[0]?.balance).toBe(0);
  });
});

test('la copia de productos y clientes se borra sin tocar las ventas', async () => {
  internet = false;
  await reabrir().add(venta('v1'));
  await writeCatalog('ana', { products: [], customers: [], savedAt: 1 });
  expect((await readCatalog('ana'))?.savedAt).toBe(1);
  await clearCatalogs();
  expect(await readCatalog('ana')).toBeUndefined();
  expect(await listPending('ana')).toHaveLength(1);
});
