// Decide a dónde puede ir cada quien. Función pura, para poder probarla.

import type { SessionStatus } from '@/stores/session';

/**
 * guest: solo sin sesión (login, registro) · session: cualquiera con sesión
 * onboarding: con sesión pero sin negocio activo · member: miembro activo
 */
export type Access = 'guest' | 'session' | 'onboarding' | 'member';

/** Nombre de la ruta a la que hay que mandarlo, o null si puede pasar. */
export function redirectFor(access: Access, status: SessionStatus): 'Login' | 'NewPassword' | 'Onboarding' | 'Home' | null {
  if (status === 'guest') return access === 'guest' ? null : 'Login';
  if (access === 'session') return null;
  if (status === 'temporary-password') return 'NewPassword';
  if (status === 'member') return access === 'member' ? null : 'Home';
  return access === 'onboarding' ? null : 'Onboarding';
}
