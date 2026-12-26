// Sube a la base las ventas que esperan en el celular, de la más vieja a la más nueva.

import { deletePendingSale, listPendingSales, putPendingSale } from '@/db/database';
import { errorMessage, isRejected } from '@/models/errors';
import { registerSale } from '@/services/sales';

/**
 * Se detiene ante una falla de conexión, y las que faltan quedan para el próximo intento.
 * Si la base rechaza una venta, la marca con el motivo y sigue con las demás.
 * isCurrentUser: evita subir ventas de una persona con la sesión de otra.
 */
export async function pushSales(userId: string, isCurrentUser: () => boolean): Promise<void> {
  // Se vuelve a leer cada vez: pueden vender mientras se sube
  for (;;) {
    const next = (await listPendingSales(userId)).find((s) => !s.error);
    if (!next || !isCurrentUser()) return;
    try {
      const secondsAgo = Math.max(0, Math.round((Date.now() - next.soldAt) / 1000));
      await registerSale(next.businessId, next.sale, secondsAgo);
    } catch (error) {
      if (!isRejected(error)) {
        console.warn('Venta sin subir, se intentará después', error);
        return;
      }
      await putPendingSale({ ...next, error: errorMessage(error) });
      continue;
    }
    // Si la app se cierra justo aquí, se vuelve a enviar y la base no la duplica
    await deletePendingSale(next.id);
  }
}
