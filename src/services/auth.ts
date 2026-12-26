// Cuentas y pertenencia al negocio. Todas las funciones lanzan el error original;
// quien las llama lo muestra con errorMessage() (models/errors.ts).

import type { Member } from '@/models/Permission';
import { supabase } from './supabase';

/** Qué quiere hacer la persona al registrarse. Se guarda hasta que confirme el correo. */
export type Signup =
  | { type: 'business'; businessName: string }
  | { type: 'code'; code: string };

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  signup: Signup | null;
  /** Entró con una clave temporal que le dio el dueño */
  mustChangePassword: boolean;
}

type AuthUser = { id: string; email?: string; user_metadata: Record<string, unknown> };

function toSessionUser(user: AuthUser): SessionUser {
  const { display_name: name, signup } = user.user_metadata;
  return {
    id: user.id,
    email: user.email ?? '',
    displayName: typeof name === 'string' ? name : '',
    signup: parseSignup(signup),
    mustChangePassword: user.user_metadata.must_change_password === true,
  };
}

// user_metadata lo puede cambiar el propio usuario: no se confía en su forma
function parseSignup(value: unknown): Signup | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (v.type === 'business' && typeof v.businessName === 'string') {
    return { type: 'business', businessName: v.businessName };
  }
  if (v.type === 'code' && typeof v.code === 'string') return { type: 'code', code: v.code };
  return null;
}

/** Sesión guardada en este celular; null si no hay. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session ? toSessionUser(data.session.user) : null;
}

export function onSignedOut(callback: () => void): void {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') callback();
  });
}

export async function signUp(email: string, password: string, displayName: string, signup: Signup): Promise<void> {
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName, signup },
      emailRedirectTo: `${window.location.origin}/`,
    },
  });
  if (error) throw error;
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return toSessionUser(data.user);
}

/** Cierra la sesión solo en este celular; funciona sin internet. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/nueva-clave`,
  });
  if (error) throw error;
}

export async function changePassword(password: string): Promise<SessionUser> {
  // Clave y marca van juntas: si la clave falla, la marca de temporal no se quita
  const { data, error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) throw error;
  return toSessionUser(data.user);
}

/** Ficha del usuario en su negocio; null si todavía no pertenece a ninguno. */
export async function getMember(userId: string): Promise<Member | null> {
  const { data, error } = await supabase
    .from('members')
    .select('id, user_id, business_id, role, display_name, permissions, active, businesses(name)')
    .eq('user_id', userId)
    .order('active', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    userId: data.user_id,
    businessId: data.business_id,
    // RLS oculta el negocio a un miembro desactivado, aunque los tipos no lo sepan
    businessName: (data.businesses as { name: string } | null)?.name ?? '',
    role: data.role === 'owner' ? 'owner' : 'seller',
    displayName: data.display_name,
    permissions: data.permissions,
    active: data.active,
  };
}

export async function createBusiness(businessName: string, displayName: string): Promise<void> {
  const { error } = await supabase.rpc('create_business', {
    p_business_name: businessName,
    p_display_name: displayName,
  });
  if (error) throw error;
}

export async function renameBusiness(businessId: string, name: string): Promise<void> {
  // select + single: si las reglas no dejan, falla en vez de no hacer nada en silencio
  const { error } = await supabase.from('businesses').update({ name }).eq('id', businessId).select('id').single();
  if (error) throw error;
}

export async function redeemInvitation(code: string, displayName: string): Promise<void> {
  const { error } = await supabase.rpc('redeem_invitation', { p_code: code, p_display_name: displayName });
  if (error) throw error;
}
