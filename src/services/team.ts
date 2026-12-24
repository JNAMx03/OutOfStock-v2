// Nombres del equipo, para mostrar quién hizo cada movimiento.

import { supabase } from './supabase';

/** Por id de usuario */
export async function getTeamNames(businessId: string): Promise<Map<string, string>> {
  const { data, error } = await supabase.rpc('team_names', { p_business_id: businessId });
  if (error) throw error;
  return new Map(data.map((row) => [row.user_id, row.display_name]));
}
