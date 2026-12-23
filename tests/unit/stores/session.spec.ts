// Sesión: abrir sin internet, permisos y cambios de usuario (src/stores/session.ts)
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Member } from '@/models/Permission';
import * as auth from '@/services/auth';
import { useSessionStore } from '@/stores/session';

vi.mock('@/services/auth');
const api = vi.mocked(auth);

const ana: auth.SessionUser = { id: 'u1', email: 'ana@example.com', displayName: 'Ana', signup: null, mustChangePassword: false };
const vendedora: Member = {
  id: 'm1', userId: 'u1', businessId: 'b1', businessName: 'Mi negocio', role: 'seller',
  displayName: 'Ana', permissions: ['sales.create'], active: true,
};
const sinRed = new TypeError('Failed to fetch');
const reabrir = () => { setActivePinia(createPinia()); return useSessionStore(); };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  localStorage.clear();
  setActivePinia(createPinia());
});

async function entrar(member: Member | null = vendedora) {
  const session = useSessionStore();
  api.signIn.mockResolvedValue(ana);
  api.getMember.mockResolvedValue(member);
  await session.signIn('ana@example.com', 'x');
  return session;
}

describe('sesión', () => {
  test('sin nada guardado empieza como invitado', async () => {
    api.getSessionUser.mockResolvedValue(null);
    const session = useSessionStore();
    await session.start();
    expect(session.status).toBe('guest');
  });

  test('sin internet se abre con la copia guardada y sus permisos', async () => {
    await entrar();
    api.getSessionUser.mockRejectedValue(sinRed);
    const session = reabrir();
    await session.start();
    await vi.waitFor(() => expect(api.getSessionUser).toHaveBeenCalled());
    expect(session.status).toBe('member');
    expect(session.can('sales.create')).toBe(true);
    expect(session.can('costs.view')).toBe(false);
  });

  test('no espera al servidor si hay copia, y luego aplica los permisos nuevos', async () => {
    await entrar();
    let responder: (u: auth.SessionUser) => void = () => undefined;
    api.getSessionUser.mockReturnValue(new Promise((r) => { responder = r; }));
    api.getMember.mockResolvedValue({ ...vendedora, active: false });
    const session = reabrir();
    await session.start();
    expect(session.status).toBe('member');
    responder(ana);
    await vi.waitFor(() => expect(session.status).toBe('disabled'));
    expect(session.can('sales.create')).toBe(false);
  });

  test('si el servidor cierra la sesión, borra la copia', async () => {
    await entrar();
    api.getSessionUser.mockRejectedValue(sinRed);
    const session = reabrir();
    await session.start();
    api.onSignedOut.mock.calls.at(-1)?.[0]();
    expect(session.status).toBe('guest');
    expect(localStorage.length).toBe(0);
  });

  test('entrar sin poder consultar el negocio queda como "unknown", no como "sin negocio"', async () => {
    const session = useSessionStore();
    api.signIn.mockResolvedValue(ana);
    api.getMember.mockRejectedValue(sinRed);
    await session.signIn('ana@example.com', 'x');
    expect(session.status).toBe('unknown');
  });

  test('una respuesta que llega después de salir no revive la sesión', async () => {
    const session = await entrar();
    let responder: (m: Member) => void = () => undefined;
    api.getMember.mockReturnValue(new Promise((r) => { responder = r; }));
    const pendiente = session.refreshMember();
    await session.signOut();
    responder(vendedora);
    await pendiente;
    expect(session.status).toBe('guest');
    expect(localStorage.length).toBe(0);
  });

  test('si el negocio sí se creó pero se perdió la respuesta, el reintento entra', async () => {
    const session = await entrar(null);
    expect(session.status).toBe('no-business');
    api.createBusiness.mockRejectedValue({ code: 'P0001', message: 'ya_tiene_negocio' });
    api.getMember.mockResolvedValue({ ...vendedora, role: 'owner' });
    await session.createBusiness('Mi negocio', 'Ana');
    expect(session.status).toBe('member');
  });

  test('con clave temporal no entra hasta poner la suya, ni reabriendo sin internet', async () => {
    const session = useSessionStore();
    api.signIn.mockResolvedValue({ ...ana, mustChangePassword: true });
    api.getMember.mockResolvedValue(vendedora);
    await session.signIn('ana@example.com', 'temporal');
    expect(session.status).toBe('temporary-password');

    api.getSessionUser.mockRejectedValue(sinRed);
    const reabierta = reabrir();
    await reabierta.start();
    expect(reabierta.status).toBe('temporary-password');

    api.changePassword.mockResolvedValue(ana);
    await reabierta.changePassword('mi-clave-propia');
    expect(reabierta.status).toBe('member');
    const otraVez = reabrir();
    await otraVez.start();
    expect(otraVez.status).toBe('member');
  });

  test('un código inválido muestra el error', async () => {
    const session = await entrar(null);
    api.redeemInvitation.mockRejectedValue({ message: 'codigo_invalido' });
    await expect(session.redeemInvitation('X', 'Ana')).rejects.toEqual({ message: 'codigo_invalido' });
    expect(session.status).toBe('no-business');
  });
});
