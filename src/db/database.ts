// Base de datos del celular (IndexedDB). Aquí esperan las ventas, los abonos y los
// fiados hasta que suben, y queda una copia de productos y clientes para trabajar sin internet.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CustomerAccount } from '@/models/Customer';
import { isSale, withPendingCustomers, withPendingStock, type Pending } from '@/models/Pending';
import type { StockedProduct } from '@/models/Product';

export interface Catalog {
  products: StockedProduct[];
  customers: CustomerAccount[];
  /** Cuándo se descargó, en milisegundos */
  savedAt: number;
}

interface Schema extends DBSchema {
  /** Todo lo que falta por subir. Se llama así porque empezó solo con ventas. */
  sales: { key: string; value: Pending; indexes: { userId: string } };
  /** Por id de usuario: cada quien ve solo lo que sus permisos le dejan */
  catalogs: { key: string; value: Catalog };
}

let connection: Promise<IDBPDatabase<Schema>> | null = null;

function database(): Promise<IDBPDatabase<Schema>> {
  connection ??= openDB<Schema>('outofstock', 1, {
    upgrade(db) {
      db.createObjectStore('sales', { keyPath: 'id' }).createIndex('userId', 'userId');
      db.createObjectStore('catalogs');
    },
    // El navegador la cerró (por ejemplo, por falta de espacio): abrirla de nuevo la próxima vez
    terminated() { connection = null; },
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

/** IndexedDB no acepta los objetos reactivos de Vue */
const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** De lo más viejo a lo más nuevo */
export async function listPending(userId: string): Promise<Pending[]> {
  const rows = await (await database()).getAllFromIndex('sales', 'userId', userId);
  return rows.sort((a, b) => a.soldAt - b.soldAt);
}

export async function putPending(item: Pending): Promise<void> {
  await (await database()).put('sales', plain(item));
}

export async function deletePending(id: string): Promise<void> {
  await (await database()).delete('sales', id);
}

/**
 * Ya subió: lo quita de la espera y lo pasa a la copia, todo a la vez. Así, si la
 * señal se vuelve a ir antes de descargar, no reaparece una deuda recién pagada.
 */
export async function finishPending(item: Pending): Promise<void> {
  const tx = (await database()).transaction(['sales', 'catalogs'], 'readwrite');
  const catalog = await tx.objectStore('catalogs').get(item.userId);
  if (catalog) {
    await tx.objectStore('catalogs').put(plain({
      ...catalog,
      products: isSale(item) ? withPendingStock(catalog.products, [item]) : catalog.products,
      customers: withPendingCustomers(catalog.customers, [item]),
    }), item.userId);
  }
  await tx.objectStore('sales').delete(item.id);
  await tx.done;
}

export async function readCatalog(userId: string): Promise<Catalog | undefined> {
  return (await database()).get('catalogs', userId);
}

export async function writeCatalog(userId: string, catalog: Catalog): Promise<void> {
  await (await database()).put('catalogs', plain(catalog), userId);
}

/** Al cerrar sesión. Lo que falta por subir NO se borra. */
export async function clearCatalogs(): Promise<void> {
  await (await database()).clear('catalogs');
}
