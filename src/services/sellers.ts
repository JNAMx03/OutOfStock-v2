// Vendedores del negocio: solo los puede ver y cambiar el dueño (lo exige la base).

import { supabase } from './supabase';

export interface SellerInfo {
  id: string;
  userId: string;
  displayName: string;
  permissions: string[];
  active: boolean;
  role: 'owner' | 'seller';
  /** Quien creó el negocio: el único que puede quitarle el rol a otro dueño */
  founder: boolean;
}

export interface Invitation {
  id: string;
  code: string;
  permissions: string[];
  expiresAt: string;
}

const toInvitation = (row: { id: string; code: string; permissions: string[]; expires_at: string }): Invitation => ({
  id: row.id,
  code: row.code,
  permissions: row.permissions,
  expiresAt: row.expires_at,
});

/** Todo el equipo: primero dueños, luego vendedores, y al final los desactivados */
export async function listTeam(businessId: string): Promise<SellerInfo[]> {
  const { data, error } = await supabase
    .from('members')
    .select('id, user_id, display_name, permissions, active, role')
    .eq('business_id', businessId)
    .order('created_at');
  if (error) throw error;
  return data
    .map((row, index): SellerInfo => ({
      id: row.id,
      userId: row.user_id,
      displayName: row.display_name,
      permissions: row.permissions,
      active: row.active,
      role: row.role === 'owner' ? 'owner' : 'seller',
      founder: index === 0,
    }))
    .sort((a, b) => Number(b.active) - Number(a.active) || a.role.localeCompare(b.role)
      || a.displayName.localeCompare(b.displayName, 'es'));
}

export async function updateSeller(
  id: string,
  changes: Partial<Pick<SellerInfo, 'permissions' | 'active'>>,
): Promise<void> {
  // single(): si RLS no deja cambiar la fila, es un error y no un "guardado" falso
  const { error } = await supabase.from('members').update(changes).eq('id', id).select('id').single();
  if (error) throw error;
}

export async function setMemberRole(id: string, role: SellerInfo['role']): Promise<void> {
  const { error } = await supabase.rpc('set_member_role', { p_member_id: id, p_role: role });
  if (error) throw error;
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
