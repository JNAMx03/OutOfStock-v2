// Base de datos del celular (IndexedDB). Aquí espera cada venta hasta que sube,
// y queda una copia de productos y clientes para vender sin internet.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CustomerAccount } from '@/models/Customer';
import type { PendingSale } from '@/models/PendingSale';
import type { StockedProduct } from '@/models/Product';

export interface Catalog {
  products: StockedProduct[];
  customers: CustomerAccount[];
  /** Cuándo se descargó, en milisegundos */
  savedAt: number;
}

interface Schema extends DBSchema {
  sales: { key: string; value: PendingSale; indexes: { userId: string } };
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

/** De la más vieja a la más nueva */
export async function listPendingSales(userId: string): Promise<PendingSale[]> {
  const rows = await (await database()).getAllFromIndex('sales', 'userId', userId);
  return rows.sort((a, b) => a.soldAt - b.soldAt);
}

export async function putPendingSale(sale: PendingSale): Promise<void> {
  await (await database()).put('sales', plain(sale));
}

export async function deletePendingSale(id: string): Promise<void> {
  await (await database()).delete('sales', id);
}

export async function readCatalog(userId: string): Promise<Catalog | undefined> {
  return (await database()).get('catalogs', userId);
}

export async function writeCatalog(userId: string, catalog: Catalog): Promise<void> {
  await (await database()).put('catalogs', plain(catalog), userId);
}

/** Al cerrar sesión. Las ventas sin subir NO se borran. */
export async function clearCatalogs(): Promise<void> {
  await (await database()).clear('catalogs');
}
