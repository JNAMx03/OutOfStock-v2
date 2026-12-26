// Dinero: saldo, movimientos y lo que se mete o se saca a mano.

import type { PaymentMethod } from '@/models/Customer';
import type { MoneyBalance, MoneyEntry } from '@/models/Money';
import { supabase } from './supabase';
import { getTeamNames } from './team';

export async function getBalance(businessId: string): Promise<MoneyBalance> {
  const { data, error } = await supabase.rpc('money_balance', { p_business_id: businessId }).single();
  if (error) throw error;
  return data;
}

/** Los últimos 100 */
export async function listMoney(businessId: string): Promise<MoneyEntry[]> {
  const [entries, names] = await Promise.all([
    supabase.rpc('money_entries', { p_business_id: businessId }),
    getTeamNames(businessId),
  ]);
  if (entries.error) throw entries.error;
  return entries.data.map((e) => ({
    kind: e.kind as MoneyEntry['kind'],
    id: e.id,
    amount: e.amount,
    method: e.method as PaymentMethod,
    detail: e.detail ?? '',
    happenedAt: e.happened_at,
    createdBy: names.get(e.created_by) ?? '',
  }));
}

/** amount positivo: se mete. Negativo: se saca. Reintentar con el mismo id no lo duplica. */
export async function registerMoney(
  id: string, businessId: string, amount: number, method: PaymentMethod, note: string,
): Promise<void> {
  const { error } = await supabase.rpc('register_money', {
    p_id: id, p_business_id: businessId, p_amount: amount, p_method: method, p_note: note,
  });
  if (error) throw error;
}

export async function voidMoney(id: string): Promise<void> {
  const { error } = await supabase.rpc('void_money', { p_id: id });
  if (error) throw error;
}
