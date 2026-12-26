// Ventas sin internet: guardar, subir y no perder nada (src/stores/outbox.ts y src/sync/)
import 'fake-indexeddb/auto';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearCatalogs, deletePendingSale, listPendingSales, readCatalog, writeCatalog } from '@/db/database';
import type { PendingSale } from '@/models/PendingSale';
import { registerSale } from '@/services/sales';
import { useOutboxStore } from '@/stores/outbox';
import { useSessionStore } from '@/stores/session';

vi.mock('@/services/auth');
vi.mock('@/services/sales');
const subir = vi.mocked(registerSale);
const sinRed = new TypeError('Failed to fetch');

const venta = (id: string, soldAt = Date.now(), userId = 'ana'): PendingSale => ({
  id, userId, businessId: 'b', customerName: 'Carlos', soldAt, error: '',
  sale: { id, customerId: 'c', newCustomerName: 'Carlos', method: 'cash', lines: [], discount: 0, paid: 0, paidMethod: 'cash' },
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
  for (const u of ['ana', 'laura']) for (const s of await listPendingSales(u)) await deletePendingSale(s.id);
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
    expect(await listPendingSales('ana')).toEqual([]);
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

test('la copia de productos y clientes se borra sin tocar las ventas', async () => {
  internet = false;
  await reabrir().add(venta('v1'));
  await writeCatalog('ana', { products: [], customers: [], savedAt: 1 });
  expect((await readCatalog('ana'))?.savedAt).toBe(1);
  await clearCatalogs();
  expect(await readCatalog('ana')).toBeUndefined();
  expect(await listPendingSales('ana')).toHaveLength(1);
});
