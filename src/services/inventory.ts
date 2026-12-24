// Productos, compras y movimientos de inventario. La base calcula existencias y
// costos, y comprueba los permisos: aquí solo se pide y se convierte.

import { bySize, type Product, type StockedProduct } from '@/models/Product';
import { supabase } from './supabase';
import { getTeamNames } from './team';

export type MovementType = 'purchase' | 'count' | 'waste' | 'own_use' | 'sale' | 'void';

export interface Movement {
  id: string;
  type: MovementType;
  units: number;
  counted: number | null;
  /** Es de una venta, o de su anulación */
  fromSale: boolean;
  note: string;
  createdAt: string;
  createdBy: string;
}

export interface PurchaseLine {
  productId: string;
  units: number;
  /** Lo pagado; null si no se tiene permiso de ver costos */
  total: number | null;
}

export interface Purchase {
  id: string;
  supplier: string;
  createdAt: string;
  createdBy: string;
  voided: boolean;
  lines: PurchaseLine[];
}

export async function listProducts(businessId: string): Promise<StockedProduct[]> {
  const [products, presentations, stock, costs] = await Promise.all([
    supabase.from('products').select('id, name, min_units, active').eq('business_id', businessId),
    supabase.from('presentations').select('id, product_id, name, units, price, for_sale, for_purchase').eq('business_id', businessId),
    supabase.from('product_stock').select('product_id, units, last_count_at').eq('business_id', businessId),
    supabase.from('product_costs').select('product_id, average').eq('business_id', businessId),
  ]);
  if (products.error) throw products.error;
  if (presentations.error) throw presentations.error;
  if (stock.error) throw stock.error;
  if (costs.error) throw costs.error;

  return products.data.sort((a, b) => a.name.localeCompare(b.name, 'es')).map((row) => {
    const mine = stock.data.find((s) => s.product_id === row.id);
    return {
      id: row.id,
      name: row.name,
      minUnits: row.min_units,
      active: row.active,
      presentations: presentations.data
        .filter((p) => p.product_id === row.id)
        .map((p) => ({
          id: p.id, name: p.name, units: p.units, price: p.price, forSale: p.for_sale, forPurchase: p.for_purchase,
        }))
        .sort(bySize),
      units: mine?.units ?? 0,
      lastCountAt: mine?.last_count_at ?? null,
      averageCost: costs.data.find((c) => c.product_id === row.id)?.average ?? null,
    };
  });
}

/** Crea o edita: el id lo pone la app. */
export async function saveProduct(businessId: string, product: Product): Promise<void> {
  const { error } = await supabase.rpc('save_product', {
    p_id: product.id,
    p_business_id: businessId,
    p_name: product.name,
    p_min_units: product.minUnits,
    p_active: product.active,
    p_presentations: product.presentations.map((p) => ({
      id: p.id, name: p.name, units: p.units, price: p.price, for_sale: p.forSale, for_purchase: p.forPurchase,
    })),
  });
  if (error) throw error;
}

/** Reintentar con el mismo id no duplica la compra. */
export async function registerPurchase(
  id: string, businessId: string, supplier: string, lines: { productId: string; units: number; total: number }[],
): Promise<void> {
  const { error } = await supabase.rpc('register_purchase', {
    p_id: id,
    p_business_id: businessId,
    p_supplier: supplier,
    p_items: lines.map((l) => ({ product_id: l.productId, units: l.units, total: l.total })),
  });
  if (error) throw error;
}

export async function voidPurchase(id: string): Promise<void> {
  const { error } = await supabase.rpc('void_purchase', { p_id: id });
  if (error) throw error;
}

/** Las últimas 50 compras */
export async function listPurchases(businessId: string): Promise<Purchase[]> {
  const [purchases, names] = await Promise.all([
    supabase.from('purchases').select('id, supplier, created_at, created_by, voided_at')
      .eq('business_id', businessId).order('created_at', { ascending: false }).limit(50),
    getTeamNames(businessId),
  ]);
  if (purchases.error) throw purchases.error;
  if (!purchases.data.length) return [];

  const movements = await supabase.from('stock_movements').select('id, purchase_id, product_id, qty')
    .eq('type', 'purchase').in('purchase_id', purchases.data.map((p) => p.id));
  if (movements.error) throw movements.error;
  const costs = await supabase.from('purchase_costs').select('movement_id, total')
    .in('movement_id', movements.data.map((m) => m.id));
  if (costs.error) throw costs.error;

  return purchases.data.map((p) => ({
    id: p.id,
    supplier: p.supplier ?? '',
    createdAt: p.created_at,
    createdBy: names.get(p.created_by) ?? '',
    voided: p.voided_at !== null,
    lines: movements.data.filter((m) => m.purchase_id === p.id).map((m) => ({
      productId: m.product_id,
      units: m.qty,
      total: costs.data.find((c) => c.movement_id === m.id)?.total ?? null,
    })),
  }));
}

/** Devuelve la diferencia contra lo que debía haber (negativa = faltan) */
export async function registerCount(id: string, productId: string, counted: number, note: string): Promise<number> {
  const { data, error } = await supabase.rpc('register_count', {
    p_id: id, p_product_id: productId, p_counted: counted, p_note: note,
  });
  if (error) throw error;
  return data;
}

export async function registerLoss(
  id: string, productId: string, type: 'waste' | 'own_use', units: number, note: string,
): Promise<void> {
  const { error } = await supabase.rpc('register_loss', {
    p_id: id, p_product_id: productId, p_type: type, p_units: units, p_note: note,
  });
  if (error) throw error;
}

/** Los últimos 100 movimientos de un producto */
export async function listMovements(businessId: string, productId: string): Promise<Movement[]> {
  const [movements, names] = await Promise.all([
    supabase.from('stock_movements').select('id, type, qty, counted, note, sale_id, created_at, created_by')
      .eq('product_id', productId).order('seq', { ascending: false }).limit(100),
    getTeamNames(businessId),
  ]);
  if (movements.error) throw movements.error;
  return movements.data.map((m) => ({
    id: m.id,
    type: m.type as MovementType,
    units: m.qty,
    counted: m.counted,
    fromSale: m.sale_id !== null,
    note: m.note ?? '',
    createdAt: m.created_at,
    createdBy: names.get(m.created_by) ?? '',
  }));
}
