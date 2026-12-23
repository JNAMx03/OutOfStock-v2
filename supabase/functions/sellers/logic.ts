// Reglas de la función "sellers": quién puede crear una cuenta de vendedor o
// cambiarle la clave. Sin nada de Deno ni de Supabase, para probarla con Vitest.

export interface Seller {
  id: string;
  userId: string;
  businessId: string;
  role: string;
  active: boolean;
}

export interface NewSeller {
  businessId: string;
  userId: string;
  displayName: string;
  permissions: string[];
}

/** Lo que las reglas necesitan del servidor (lo conecta index.ts). */
export interface Backend {
  isOwner(userId: string, businessId: string): Promise<boolean>;
  findMember(memberId: string): Promise<Seller | null>;
  countOtherBusinesses(userId: string, businessId: string): Promise<number>;
  /** Devuelve el id del usuario, o lanza Rejected('correo_en_uso') / Rejected('correo_invalido') */
  createUser(email: string, password: string, displayName: string): Promise<string>;
  deleteUser(userId: string): Promise<void>;
  insertSeller(seller: NewSeller): Promise<void>;
  setTemporaryPassword(userId: string, password: string): Promise<void>;
}

/** Error previsto: la app traduce la clave a un mensaje (src/models/errors.ts). */
export class Rejected extends Error {}

// Sin 0/O, 1/I/L ni letras parecidas: la clave se dicta o se copia a mano.
// Son 32 símbolos exactos, así que "byte % 32" no favorece a ninguno.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ@';

export function temporaryPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8)}`;
}

const isText = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;

export async function handle(callerId: string, body: unknown, backend: Backend): Promise<{ password: string }> {
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (input.action === 'create') return create(callerId, input, backend);
  if (input.action === 'reset-password') return resetPassword(callerId, input, backend);
  throw new Rejected('datos_invalidos');
}

async function create(callerId: string, input: Record<string, unknown>, backend: Backend) {
  const { businessId, displayName, email, permissions } = input;
  if (
    !isText(businessId, 36) || !isText(displayName, 60) || !isText(email, 254) ||
    !Array.isArray(permissions) || !permissions.every((p) => typeof p === 'string')
  ) {
    throw new Rejected('datos_invalidos');
  }
  if (!(await backend.isOwner(callerId, businessId))) throw new Rejected('solo_dueno');

  const password = temporaryPassword();
  const userId = await backend.createUser(email.trim().toLowerCase(), password, displayName.trim());
  try {
    await backend.insertSeller({ businessId, userId, displayName: displayName.trim(), permissions });
  } catch (error) {
    // No dejar una cuenta suelta que bloquee volver a intentarlo con ese correo
    await backend.deleteUser(userId);
    throw error;
  }
  return { password };
}

async function resetPassword(callerId: string, input: Record<string, unknown>, backend: Backend) {
  if (!isText(input.memberId, 36)) throw new Rejected('datos_invalidos');
  const seller = await backend.findMember(input.memberId);
  // Mismo error si no existe o es de otro negocio: no se revela cuál de las dos
  if (!seller || !(await backend.isOwner(callerId, seller.businessId))) throw new Rejected('solo_dueno');
  if (seller.role !== 'seller') throw new Rejected('solo_dueno');
  if (!seller.active) throw new Rejected('vendedor_inactivo');
  // Un exvendedor puede trabajar hoy en otro negocio con la misma cuenta:
  // cambiarle la clave le daría a este dueño la entrada a ese otro negocio
  if ((await backend.countOtherBusinesses(seller.userId, seller.businessId)) > 0) {
    throw new Rejected('cuenta_compartida');
  }

  const password = temporaryPassword();
  await backend.setTemporaryPassword(seller.userId, password);
  return { password };
}
