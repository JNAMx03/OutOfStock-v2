// Ventas guardadas en este celular que todavía no llegan a la base.

import type { CustomerAccount } from './Customer';
import type { StockedProduct } from './Product';
import { subtotal, unitsOf, type SaleDraft } from './Sale';

export interface PendingSale {
  /** El mismo id de la venta */
  id: string;
  /** Solo la sube quien la hizo */
  userId: string;
  businessId: string;
  customerName: string;
  sale: SaleDraft;
  /** Cuándo se vendió, en milisegundos */
  soldAt: number;
  /** Por qué la base no la aceptó; '' = falta subirla */
  error: string;
}

export const saleTotal = (sale: SaleDraft) => subtotal(sale.lines) - sale.discount;

/** Existencias descontando lo vendido que aún no se ha subido */
export function withPendingStock(products: StockedProduct[], pending: PendingSale[]): StockedProduct[] {
  return products.map((p) => ({
    ...p, units: p.units - pending.reduce((sum, { sale }) => sum + unitsOf(sale.lines, p.id), 0),
  }));
}

/** Clientes con los que se crearon al vender y lo fiado que aún no se ha subido */
export function withPendingCustomers(customers: CustomerAccount[], pending: PendingSale[]): CustomerAccount[] {
  const byId = new Map(customers.map((c) => [c.id, { ...c }]));
  for (const { sale, customerName } of pending) {
    const customer = byId.get(sale.customerId) ?? {
      id: sale.customerId, name: customerName, phone: '', note: '', active: true,
      balance: 0, lastPaymentAt: null, lastMovementAt: null,
    };
    if (sale.method === 'credit') customer.balance += saleTotal(sale) - sale.paid;
    byId.set(customer.id, customer);
  }
  return [...byId.values()];
}
