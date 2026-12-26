// PERMISOS - Lo que el dueño puede añadir o quitar a cada vendedor.
// Debe coincidir con private.permisos_validos en supabase/migrations/.
// Aquí solo sirven para mostrar u ocultar cosas: quien protege los datos es la base.

export const PERMISSIONS = {
  'sales.create': 'Vender',
  'sales.credit': 'Vender fiado y recibir abonos',
  'sales.void': 'Anular ventas, fiados y abonos',
  'stock.view': 'Ver existencias',
  'stock.adjust': 'Corregir cantidades y sacar dañadas',
  'products.manage': 'Crear productos y cambiar precios',
  'purchases.create': 'Registrar compras',
  'cash.manage': 'Abrir y cerrar su caja',
  'costs.view': 'Ver costos',
  'reports.view': 'Ver y anotar el dinero (con costos, también las ganancias)',
} as const;

export type Permission = keyof typeof PERMISSIONS;

/** Los que se muestran: la caja diaria todavía no existe y su interruptor no haría nada */
export const VISIBLE_PERMISSIONS = (Object.keys(PERMISSIONS) as Permission[]).filter((p) => p !== 'cash.manage');

/** Con qué empieza un vendedor nuevo (igual que el valor por defecto en la base) */
export const DEFAULT_PERMISSIONS: readonly Permission[] = ['sales.create', 'stock.view', 'cash.manage'];

/** El usuario dentro de un negocio */
export interface Member {
  id: string;
  userId: string;
  businessId: string;
  /** Vacío si el miembro está desactivado (la base ya no le muestra el negocio) */
  businessName: string;
  role: 'owner' | 'seller';
  displayName: string;
  permissions: string[];
  active: boolean;
}

export function can(member: Member | null | undefined, permission: Permission): boolean {
  if (!member?.active) return false;
  return member.role === 'owner' || member.permissions.includes(permission);
}
