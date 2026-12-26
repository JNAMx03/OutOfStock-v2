// Lo guardado en este celular que todavía no llega a la base: ventas, abonos y fiados.

import type { CustomerAccount, PaymentMethod } from './Customer';
import type { StockedProduct } from './Product';
import { subtotal, unitsOf, type SaleDraft } from './Sale';

interface PendingBase {
  /** El mismo id de la venta, el abono o el fiado */
  id: string;
  /** Solo lo sube quien lo hizo */
  userId: string;
  businessId: string;
  customerName: string;
  /** Cuándo pasó, en milisegundos */
  soldAt: number;
  /** Por qué la base no lo aceptó; '' = falta subirlo */
  error: string;
}

export interface PendingSale extends PendingBase {
  sale: SaleDraft;
}

export interface PendingEntry extends PendingBase {
  entry: {
    customerId: string;
    amount: number;
    /** null = fiado; con método = abono */
    method: PaymentMethod | null;
    note: string;
  };
}

export type Pending = PendingSale | PendingEntry;

export const isSale = (p: Pending): p is PendingSale => 'sale' in p;

export const saleTotal = (sale: SaleDraft) => subtotal(sale.lines) - sale.discount;

export const pendingKind = (p: Pending) => (isSale(p) ? 'venta' : p.entry.method ? 'abono' : 'fiado');
export const pendingAmount = (p: Pending) => (isSale(p) ? saleTotal(p.sale) : p.entry.amount);
const customerOf = (p: Pending) => (isSale(p) ? p.sale.customerId : p.entry.customerId);

/** Cuánto cambia lo que debe el cliente: positivo si debe más */
export function debtChange(p: Pending): number {
  if (!isSale(p)) return p.entry.method ? -p.entry.amount : p.entry.amount;
  return p.sale.method === 'credit' ? saleTotal(p.sale) - p.sale.paid : 0;
}

/** "2 ventas y 1 abono" */
export function describePending(list: Pending[]): string {
  const parts = (['venta', 'abono', 'fiado'] as const).flatMap((kind) => {
    const count = list.filter((p) => pendingKind(p) === kind).length;
    return count ? `${count} ${kind}${count === 1 ? '' : 's'}` : [];
  });
  const last = parts.pop() ?? '';
  return parts.length ? `${parts.join(', ')} y ${last}` : last;
}

/** Lo que falta por subir de la cuenta de un cliente, de lo más nuevo a lo más viejo */
export const pendingOf = (list: Pending[], customerId: string) =>
  list.filter((p) => !p.error && customerOf(p) === customerId && debtChange(p) !== 0).reverse();

/** Existencias descontando lo vendido que aún no se ha subido */
export function withPendingStock(products: StockedProduct[], pending: PendingSale[]): StockedProduct[] {
  return products.map((p) => ({
    ...p, units: p.units - pending.reduce((sum, { sale }) => sum + unitsOf(sale.lines, p.id), 0),
  }));
}

/** Clientes con los que se crearon al vender, y con lo fiado y abonado que aún no se ha subido */
export function withPendingCustomers(customers: CustomerAccount[], pending: Pending[]): CustomerAccount[] {
  const byId = new Map(customers.map((c) => [c.id, { ...c }]));
  for (const p of pending) {
    // Un abono rechazado no baja la deuda: casi siempre es que ya lo habían anotado
    if (!isSale(p) && p.error) continue;
    const customer: CustomerAccount = byId.get(customerOf(p)) ?? {
      id: customerOf(p), name: p.customerName, phone: '', note: '', active: true,
      balance: 0, lastPaymentAt: null, lastMovementAt: null,
    };
    byId.set(customer.id, customer);
    const change = debtChange(p);
    if (!change) continue;
    const date = new Date(p.soldAt).toISOString();
    if (change < 0) customer.lastPaymentAt = date;
    if (change < 0 || customer.balance <= 0) customer.owingSince = date;
    // Si otro celular ya anotó el pago, no mostrar un saldo a favor que no existe
    customer.balance = Math.max(0, customer.balance + change);
    if (!customer.balance) customer.owingSince = null;
  }
  return [...byId.values()];
}
