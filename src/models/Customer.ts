// Clientes y su cuaderno de fiados.

import { daysSince } from './format';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  note: string;
  active: boolean;
}

export interface CustomerAccount extends Customer {
  /** Lo que debe */
  balance: number;
  lastPaymentAt: string | null;
  lastMovementAt: string | null;
  /** Último abono o, si no ha abonado, cuándo empezó a deber. Vacío si está al día. */
  owingSince?: string | null;
}

/** Días sin pagar para recordárselo al dueño */
export const OVERDUE_DAYS = 15;

export const isOverdue = (c: CustomerAccount, now?: Date) =>
  c.balance > 0 && !!c.owingSince && daysSince(c.owingSince, now) >= OVERDUE_DAYS;

export type PaymentMethod = 'cash' | 'transfer';
export const METHODS: Record<PaymentMethod, string> = { cash: 'Efectivo', transfer: 'Transferencia' };

/** Texto sin tildes ni mayúsculas, para buscar "jose" y encontrar "José" */
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Filtra por nombre o teléfono; primero quien más debe. Entre los que deben, antes los atrasados. */
export function searchCustomers(list: CustomerAccount[], query: string, onlyDebtors: boolean): CustomerAccount[] {
  const text = simplify(query.trim());
  const digits = query.replace(/\D/g, '');
  return list
    .filter((c) => c.active || c.balance > 0)
    .filter((c) => !onlyDebtors || c.balance > 0)
    .filter((c) => !text || simplify(c.name).includes(text) || (digits && c.phone.replace(/\D/g, '').includes(digits)))
    .sort((a, b) => (onlyDebtors ? Number(isOverdue(b)) - Number(isOverdue(a)) : 0)
      || b.balance - a.balance || a.name.localeCompare(b.name, 'es'));
}

/** Los que coinciden con lo que se va escribiendo al vender */
export function suggestCustomers(list: CustomerAccount[], query: string): CustomerAccount[] {
  if (!query.trim()) return [];
  return searchCustomers(list, query, false).sort((a, b) => a.name.localeCompare(b.name, 'es')).slice(0, 5);
}

/** El cliente que ya se llama así, sin fijarse en tildes ni mayúsculas */
export function findByName(list: CustomerAccount[], name: string): CustomerAccount | undefined {
  const text = simplify(name.trim());
  return text ? searchCustomers(list, '', false).find((c) => simplify(c.name.trim()) === text) : undefined;
}

export const totalOwed = (list: CustomerAccount[]) => list.reduce((sum, c) => sum + c.balance, 0);
