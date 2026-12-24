// Clientes y su cuaderno de fiados.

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
}

export type PaymentMethod = 'cash' | 'transfer';
export const METHODS: Record<PaymentMethod, string> = { cash: 'Efectivo', transfer: 'Transferencia' };

/** Texto sin tildes ni mayúsculas, para buscar "jose" y encontrar "José" */
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Filtra por nombre o teléfono; primero quien más debe. */
export function searchCustomers(list: CustomerAccount[], query: string, onlyDebtors: boolean): CustomerAccount[] {
  const text = simplify(query.trim());
  const digits = query.replace(/\D/g, '');
  return list
    .filter((c) => c.active || c.balance > 0)
    .filter((c) => !onlyDebtors || c.balance > 0)
    .filter((c) => !text || simplify(c.name).includes(text) || (digits && c.phone.replace(/\D/g, '').includes(digits)))
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name, 'es'));
}

export const totalOwed = (list: CustomerAccount[]) => list.reduce((sum, c) => sum + c.balance, 0);
