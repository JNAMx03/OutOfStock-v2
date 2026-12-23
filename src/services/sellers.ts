// Vendedores del negocio: solo los puede ver y cambiar el dueño (lo exige la base).

import { supabase } from './supabase';

export interface SellerInfo {
  id: string;
  displayName: string;
  permissions: string[];
  active: boolean;
}

export interface Invitation {
  id: string;
  code: string;
  permissions: string[];
  expiresAt: string;
}

const SELLER_COLUMNS = 'id, display_name, permissions, active';

const toSeller = (row: { id: string; display_name: string; permissions: string[]; active: boolean }): SellerInfo => ({
  id: row.id,
  displayName: row.display_name,
  permissions: row.permissions,
  active: row.active,
});

const toInvitation = (row: { id: string; code: string; permissions: string[]; expires_at: string }): Invitation => ({
  id: row.id,
  code: row.code,
  permissions: row.permissions,
  expiresAt: row.expires_at,
});

export async function listSellers(businessId: string): Promise<SellerInfo[]> {
  const { data, error } = await supabase
    .from('members')
    .select(SELLER_COLUMNS)
    .eq('business_id', businessId)
    .eq('role', 'seller')
    .order('active', { ascending: false })
    .order('display_name');
  if (error) throw error;
  return data.map(toSeller);
}

/** null si no existe o no es un vendedor de este negocio */
export async function getSeller(businessId: string, id: string): Promise<SellerInfo | null> {
  const { data, error } = await supabase
    .from('members')
    .select(SELLER_COLUMNS)
    .eq('business_id', businessId)
    .eq('role', 'seller')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data && toSeller(data);
}

/** Guarda los cambios y devuelve la ficha como quedó en la base. */
export async function updateSeller(
  id: string,
  changes: Partial<Pick<SellerInfo, 'permissions' | 'active'>>,
): Promise<SellerInfo> {
  // single(): si RLS no deja cambiar la fila, es un error y no un "guardado" falso
  const { data, error } = await supabase.from('members').update(changes).eq('id', id).select(SELLER_COLUMNS).single();
  if (error) throw error;
  return toSeller(data);
}

/** Llama a la función del servidor y deja su error como { message: 'clave' }. */
async function callSellers(body: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ password: string }>('sellers', { body });
  if (error) {
    if (error.context instanceof Response) {
      const detail = (await error.context.json().catch(() => null)) as { error?: unknown } | null;
      if (typeof detail?.error === 'string') throw new Error(detail.error);
    }
    throw error;
  }
  if (!data?.password) throw new Error('error_interno');
  return data.password;
}

/** Crea la cuenta y devuelve la clave temporal; no se puede volver a consultar. */
export function createSeller(
  businessId: string, displayName: string, email: string, permissions: string[],
): Promise<string> {
  return callSellers({ action: 'create', businessId, displayName, email, permissions });
}

export function resetSellerPassword(memberId: string): Promise<string> {
  return callSellers({ action: 'reset-password', memberId });
}

/** Códigos que todavía se pueden usar */
export async function listInvitations(businessId: string): Promise<Invitation[]> {
  const { data, error } = await supabase
    .from('invitations')
    .select('id, code, permissions, expires_at')
    .eq('business_id', businessId)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(toInvitation);
}

export async function createInvitation(businessId: string, permissions: string[]): Promise<Invitation> {
  const { data, error } = await supabase.rpc('create_invitation', {
    p_business_id: businessId,
    p_permissions: permissions,
  });
  if (error) throw error;
  return toInvitation(data);
}

export async function cancelInvitation(id: string): Promise<void> {
  const { error } = await supabase.from('invitations').delete().eq('id', id);
  if (error) throw error;
}
