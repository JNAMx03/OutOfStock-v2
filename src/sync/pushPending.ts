// Sube a la base lo que espera en el celular, de lo más viejo a lo más nuevo.
// El orden importa: un abono puede ser de una venta que tampoco ha subido.

import { finishPending, listPending, putPending } from '@/db/database';
import { errorMessage, isRejected } from '@/models/errors';
import { isSale, type Pending } from '@/models/Pending';
import { registerEntry } from '@/services/customers';
import { registerSale } from '@/services/sales';

function send(p: Pending): Promise<void> {
  const secondsAgo = Math.max(0, Math.round((Date.now() - p.soldAt) / 1000));
  if (isSale(p)) return registerSale(p.businessId, p.sale, secondsAgo);
  const { customerId, amount, method, note } = p.entry;
  return registerEntry(p.id, customerId, amount, method, note, secondsAgo);
}

/**
 * Se detiene ante una falla de conexión, y lo que falta queda para el próximo intento.
 * Si la base rechaza algo, lo marca con el motivo y sigue con lo demás.
 * isCurrentUser: evita subir lo de una persona con la sesión de otra.
 */
export async function pushPending(userId: string, isCurrentUser: () => boolean): Promise<void> {
  // Se vuelve a leer cada vez: pueden vender mientras se sube
  for (;;) {
    const next = (await listPending(userId)).find((p) => !p.error);
    if (!next || !isCurrentUser()) return;
    try {
      await send(next);
    } catch (error) {
      if (!isRejected(error)) {
        console.warn('Sin subir, se intentará después', error);
        return;
      }
      await putPending({ ...next, error: errorMessage(error) });
      continue;
    }
    // Si la app se cierra justo aquí, se vuelve a enviar y la base no lo duplica
    await finishPending(next);
  }
}
