// Sesión actual: quién es el usuario, a qué negocio pertenece y qué puede hacer.
// Guarda una copia en el celular para abrir la app al instante y sin internet.

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { can as memberCan, type Member, type Permission } from '@/models/Permission';
import { clearCatalogs } from '@/db/database';
import * as auth from '@/services/auth';

const CACHE_KEY = 'outofstock.session';

/**
 * guest: sin sesión · temporary-password: debe poner su propia clave
 * unknown: con sesión, falta consultar su negocio
 * no-business: aún sin negocio · disabled: desactivado por el dueño · member: listo
 */
export type SessionStatus = 'guest' | 'temporary-password' | 'unknown' | 'no-business' | 'disabled' | 'member';

interface Cache {
  user: auth.SessionUser;
  member: Member | null;
}

function readCache(): Cache | null {
  try {
    const cache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Cache | null;
    return cache?.user?.id ? cache : null;
  } catch {
    return null;
  }
}

export const useSessionStore = defineStore('session', () => {
  const user = ref<auth.SessionUser | null>(null);
  /** undefined = todavía no se ha podido consultar */
  const member = ref<Member | null | undefined>(undefined);

  const status = computed<SessionStatus>(() => {
    if (!user.value) return 'guest';
    if (user.value.mustChangePassword) return 'temporary-password';
    if (member.value === undefined) return 'unknown';
    if (member.value === null) return 'no-business';
    return member.value.active ? 'member' : 'disabled';
  });

  function can(permission: Permission): boolean {
    return memberCan(member.value, permission);
  }

  function clear(): void {
    user.value = null;
    member.value = undefined;
    localStorage.removeItem(CACHE_KEY);
    clearCatalogs().catch((error: unknown) => console.warn('No se pudo limpiar la copia local', error));
  }

  function setUser(next: auth.SessionUser): void {
    // Si entró otra persona, no heredar el negocio de la anterior
    if (user.value?.id !== next.id) member.value = undefined;
    user.value = next;
  }

  function saveCache(): void {
    if (!user.value || member.value === undefined) return;
    localStorage.setItem(CACHE_KEY, JSON.stringify({ user: user.value, member: member.value } satisfies Cache));
  }

  /** Consulta el negocio y los permisos actuales. Lanza el error si no se pudo. */
  async function refreshMember(): Promise<void> {
    const id = user.value?.id;
    if (!id) return;
    const next = await auth.getMember(id);
    // Pudo cerrar sesión mientras llegaba la respuesta
    if (!user.value || user.value.id !== id) return;
    member.value = next;
    saveCache();
  }

  async function verify(): Promise<void> {
    try {
      const current = await auth.getSessionUser();
      if (!current) return clear();
      setUser(current);
      await refreshMember();
    } catch (error) {
      // Sin internet se sigue con la copia guardada. Si el servidor rechazó la
      // sesión, Supabase avisa con SIGNED_OUT y se limpia en onSignedOut.
      console.warn('No se pudo verificar la sesión', error);
    }
  }

  let started: Promise<void> | null = null;

  /** Se llama antes de mostrar la primera página; las siguientes veces no repite trabajo. */
  function start(): Promise<void> {
    started ??= (async () => {
      auth.onSignedOut(clear);
      // Al volver la conexión o reabrir la app, traer permisos nuevos
      const recheck = () => {
        if (user.value && navigator.onLine && document.visibilityState === 'visible') void verify();
      };
      window.addEventListener('online', recheck);
      document.addEventListener('visibilitychange', recheck);

      const cache = readCache();
      // Con un enlace del correo la sesión nueva viene en la dirección: hay que esperarla
      const fromEmailLink = window.location.hash.includes('access_token=');
      if (cache && !fromEmailLink) {
        user.value = cache.user;
        member.value = cache.member;
        void verify();
      } else {
        await verify();
      }
    })();
    return started;
  }

  async function signIn(email: string, password: string): Promise<void> {
    setUser(await auth.signIn(email, password));
    await refreshMember().catch(() => undefined); // queda 'unknown' y la app ofrece reintentar
  }

  async function changePassword(password: string): Promise<void> {
    setUser(await auth.changePassword(password));
    saveCache();
  }

  async function signOut(): Promise<void> {
    await auth.signOut();
    clear();
  }

  /** Une al usuario a un negocio y actualiza su ficha. */
  async function join(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      // Si un intento anterior sí funcionó pero se perdió la respuesta, ya es miembro
      await refreshMember().catch(() => undefined);
      if (status.value === 'member') return;
      throw error;
    }
    await refreshMember();
  }

  const createBusiness = (businessName: string, displayName: string) =>
    join(() => auth.createBusiness(businessName, displayName));

  async function renameBusiness(name: string): Promise<void> {
    if (!member.value) return;
    await auth.renameBusiness(member.value.businessId, name);
    member.value = { ...member.value, businessName: name };
    saveCache();
  }

  const redeemInvitation = (code: string, displayName: string) =>
    join(() => auth.redeemInvitation(code, displayName));

  return {
    user, member, status, can, start, refreshMember,
    signIn, signOut, changePassword, createBusiness, redeemInvitation, renameBusiness,
  };
});
