// @vitest-environment node
// Reglas de la función del servidor que crea cuentas de vendedor
// (supabase/functions/sellers/logic.ts), con un servidor simulado.

import { beforeEach, describe, expect, test, vi } from 'vitest';
import { handle, Rejected, temporaryPassword, type Backend, type Seller } from '../../supabase/functions/sellers/logic';

const vendedor: Seller = { id: 'm2', userId: 'vendedor', businessId: 'b1', role: 'seller', active: true };

const backend = {
  isOwner: vi.fn<Backend['isOwner']>(),
  findMember: vi.fn<Backend['findMember']>(),
  countOtherBusinesses: vi.fn<Backend['countOtherBusinesses']>(),
  createUser: vi.fn<Backend['createUser']>(),
  deleteUser: vi.fn<Backend['deleteUser']>(),
  insertSeller: vi.fn<Backend['insertSeller']>(),
  setTemporaryPassword: vi.fn<Backend['setTemporaryPassword']>(),
} satisfies Backend;

const nueva = {
  action: 'create', businessId: 'b1', displayName: ' Beto ', email: ' Beto@Example.com ', permissions: ['sales.create'],
};
const cambiar = { action: 'reset-password', memberId: 'm2' };

beforeEach(() => {
  vi.resetAllMocks();
  backend.isOwner.mockImplementation(async (user, business) => user === 'dueno' && business === 'b1');
  backend.findMember.mockResolvedValue(vendedor);
  backend.countOtherBusinesses.mockResolvedValue(0);
  backend.createUser.mockResolvedValue('nuevo');
});

describe('crear cuenta', () => {
  test('el dueño crea la cuenta y recibe la clave temporal', async () => {
    const { password } = await handle('dueno', nueva, backend);
    expect(backend.createUser).toHaveBeenCalledWith('beto@example.com', password, 'Beto');
    expect(backend.insertSeller).toHaveBeenCalledWith({
      businessId: 'b1', userId: 'nuevo', displayName: 'Beto', permissions: ['sales.create'],
    });
  });

  test('quien no es dueño de ese negocio no crea nada', async () => {
    await expect(handle('vendedor', nueva, backend)).rejects.toThrow('solo_dueno');
    await expect(handle('dueno', { ...nueva, businessId: 'b2' }, backend)).rejects.toThrow('solo_dueno');
    expect(backend.createUser).not.toHaveBeenCalled();
  });

  test('si no se pudo agregar al negocio, borra la cuenta recién creada', async () => {
    backend.insertSeller.mockRejectedValue(new Error('check constraint'));
    await expect(handle('dueno', nueva, backend)).rejects.toThrow('check constraint');
    expect(backend.deleteUser).toHaveBeenCalledWith('nuevo');
  });

  test('un correo en uso no borra la cuenta de otra persona', async () => {
    backend.createUser.mockRejectedValue(new Rejected('correo_en_uso'));
    await expect(handle('dueno', nueva, backend)).rejects.toThrow('correo_en_uso');
    expect(backend.deleteUser).not.toHaveBeenCalled();
  });

  test.each([
    null, 'texto', {}, { ...nueva, action: 'borrar' }, { ...nueva, displayName: '  ' },
    { ...nueva, displayName: 'x'.repeat(61) }, { ...nueva, email: 5 }, { ...nueva, permissions: 'todos' },
    { ...nueva, permissions: [1] },
  ])('rechaza datos con mala forma: %j', async (body) => {
    await expect(handle('dueno', body, backend)).rejects.toThrow('datos_invalidos');
    expect(backend.createUser).not.toHaveBeenCalled();
  });
});

describe('clave temporal nueva', () => {
  test('el dueño se la pone a su vendedor', async () => {
    const { password } = await handle('dueno', cambiar, backend);
    expect(backend.setTemporaryPassword).toHaveBeenCalledWith('vendedor', password);
  });

  test.each<[string, Seller | null, string]>([
    ['un miembro que no existe', null, 'solo_dueno'],
    ['un vendedor de otro negocio', { ...vendedor, businessId: 'b2' }, 'solo_dueno'],
    ['otro dueño', { ...vendedor, role: 'owner' }, 'solo_dueno'],
    ['un vendedor desactivado', { ...vendedor, active: false }, 'vendedor_inactivo'],
  ])('no se la cambia a %s', async (_, member, error) => {
    backend.findMember.mockResolvedValue(member);
    await expect(handle('dueno', cambiar, backend)).rejects.toThrow(error);
    expect(backend.setTemporaryPassword).not.toHaveBeenCalled();
  });

  test('no se la cambia a quien también está en otro negocio', async () => {
    backend.countOtherBusinesses.mockResolvedValue(1);
    await expect(handle('dueno', cambiar, backend)).rejects.toThrow('cuenta_compartida');
    expect(backend.setTemporaryPassword).not.toHaveBeenCalled();
  });

  test('un vendedor no le cambia la clave a nadie', async () => {
    await expect(handle('vendedor', cambiar, backend)).rejects.toThrow('solo_dueno');
  });
});

test('la clave temporal es larga, legible y distinta cada vez', () => {
  const claves = Array.from({ length: 200 }, temporaryPassword);
  expect(new Set(claves).size).toBe(200);
  for (const clave of claves) expect(clave).toMatch(/^[2-9A-HJKMNP-Z@]{4}(-[2-9A-HJKMNP-Z@]{4}){2}$/);
});
