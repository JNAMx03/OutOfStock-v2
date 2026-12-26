// Dinero del negocio: uno solo, compartido. El saldo lo calcula la base.

import type { PaymentMethod } from './Customer';

export interface MoneyBalance {
  cash: number;
  transfer: number;
}

export interface MoneyEntry {
  kind: 'sale' | 'payment' | 'purchase' | 'manual';
  /** De la venta, el abono, la compra o el movimiento a mano */
  id: string;
  /** Positivo: entró. Negativo: salió. */
  amount: number;
  method: PaymentMethod;
  /** Cliente, proveedor o motivo */
  detail: string;
  happenedAt: string;
  createdBy: string;
}

/** Título de un movimiento: "Venta · Carlos", "Se sacó · Almuerzo" */
export function describeEntry(entry: Pick<MoneyEntry, 'kind' | 'amount' | 'detail'>): string {
  const label = {
    sale: 'Venta', payment: 'Abono', purchase: 'Compra', manual: entry.amount > 0 ? 'Se metió' : 'Se sacó',
  }[entry.kind];
  return entry.detail ? `${label} · ${entry.detail}` : label;
}
