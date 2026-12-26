// Ganancias entre dos fechas.

import type { DayProfit, ProfitReport } from '@/models/Profit';
import { supabase } from './supabase';

export async function getProfit(businessId: string, from: Date, to: Date): Promise<ProfitReport> {
  const { data, error } = await supabase.rpc('profit_report', {
    p_business_id: businessId, p_from: from.toISOString(), p_to: to.toISOString(),
  });
  if (error) throw error;
  const row = (kind: string) => data.find((r) => r.kind === kind);
  return {
    products: data.filter((r) => r.kind === 'sale').map((r) => ({
      id: r.product_id, name: r.name, units: r.units, collected: r.collected, cost: r.cost, noCost: r.no_cost,
    })),
    manualDebts: row('debt')?.no_cost ?? 0,
    waste: row('waste')?.cost ?? 0,
    ownUse: row('own_use')?.cost ?? 0,
    owed: row('owed')?.collected ?? 0,
  };
}

/** midnights: ver lastDays() */
export async function getDailyProfit(businessId: string, midnights: Date[]): Promise<DayProfit[]> {
  const { data, error } = await supabase.rpc('profit_by_day', {
    p_business_id: businessId, p_days: midnights.map((d) => d.toISOString()),
  });
  if (error) throw error;
  return data.map((r) => ({ day: new Date(r.day), profit: r.profit, received: r.received }));
}
