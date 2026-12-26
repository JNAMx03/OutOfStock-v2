// Clientes, fiados y abonos. El saldo lo calcula la base sumando movimientos.

import type { Customer, CustomerAccount, PaymentMethod } from '@/models/Customer';
import { supabase } from './supabase';
import { getTeamNames } from './team';

export interface LedgerEntry {
  id: string;
  type: 'debt' | 'payment' | 'void';
  /** Positivo: debe más. Negativo: debe menos. */
  amount: number;
  method: PaymentMethod | null;
  note: string;
  voided: boolean;
  /** Venta de la que viene, si viene de una */
  saleId: string | null;
  createdAt: string;
  createdBy: string;
}

export async function listCustomers(businessId: string): Promise<CustomerAccount[]> {
  const [customers, balances] = await Promise.all([
    supabase.from('customers').select('id, name, phone, note, active').eq('business_id', businessId),
    supabase.from('customer_balances').select('customer_id, balance, last_payment_at, last_movement_at, owing_since').eq('business_id', businessId),
  ]);
  if (customers.error) throw customers.error;
  if (balances.error) throw balances.error;
  const byCustomer = new Map(balances.data.map((b) => [b.customer_id, b]));
  return customers.data.map((c) => {
    const account = byCustomer.get(c.id);
    return {
      id: c.id, name: c.name, phone: c.phone ?? '', note: c.note ?? '', active: c.active,
      balance: account?.balance ?? 0,
      lastPaymentAt: account?.last_payment_at ?? null,
      lastMovementAt: account?.last_movement_at ?? null,
      owingSince: account?.owing_since ?? null,
    };
  });
}

export async function createCustomer(businessId: string, customer: Customer): Promise<void> {
  const { error } = await supabase.from('customers').insert({
    id: customer.id, business_id: businessId, name: customer.name,
    phone: customer.phone || null, note: customer.note || null,
  });
  // 23505: un intento anterior sí llegó, pero se perdió la respuesta
  if (error && error.code !== '23505') throw error;
}

export async function updateCustomer(customer: Customer): Promise<void> {
  const { error } = await supabase.from('customers').update({
    name: customer.name, phone: customer.phone || null, note: customer.note || null, active: customer.active,
  }).eq('id', customer.id).select('id').single();
  if (error) throw error;
}

/** Los últimos 100 fiados y abonos */
export async function listLedger(businessId: string, customerId: string): Promise<LedgerEntry[]> {
  const [entries, names] = await Promise.all([
    supabase.from('customer_movements').select('id, type, amount, method, note, void_of, sale_id, created_at, created_by')
      .eq('customer_id', customerId).order('seq', { ascending: false }).limit(100),
    getTeamNames(businessId),
  ]);
  if (entries.error) throw entries.error;
  const voided = new Set(entries.data.map((e) => e.void_of));
  return entries.data.map((e) => ({
    id: e.id,
    type: e.type as LedgerEntry['type'],
    amount: e.amount,
    method: e.method as PaymentMethod | null,
    note: e.note ?? '',
    voided: voided.has(e.id),
    saleId: e.sale_id,
    createdAt: e.created_at,
    createdBy: names.get(e.created_by) ?? '',
  }));
}

/** method null = fiado; con método = abono. Reintentar con el mismo id no lo duplica. */
export async function registerEntry(
  id: string, customerId: string, amount: number, method: PaymentMethod | null, note: string, secondsAgo = 0,
): Promise<void> {
  const { error } = await supabase.rpc('register_customer_movement', {
    p_id: id,
    p_customer_id: customerId,
    p_amount: amount,
    // El generador de tipos no sabe que este parámetro acepta null
    p_method: method as string,
    p_note: note,
    p_seconds_ago: secondsAgo,
  });
  if (error) throw error;
}

export async function voidEntry(id: string, entryId: string): Promise<void> {
  const { error } = await supabase.rpc('void_customer_movement', { p_id: id, p_movement_id: entryId });
  if (error) throw error;
}
