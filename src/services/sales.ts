// Ventas. La base descuenta el inventario y anota la deuda en la misma operación.

import type { PaymentMethod } from '@/models/Customer';
import type { ExportedSale } from '@/models/salesCsv';
import type { SaleDraft, SaleLine, SaleMethod } from '@/models/Sale';
import { supabase } from './supabase';
import { getTeamNames } from './team';

export interface SaleSummary {
  id: string;
  customerName: string;
  method: SaleMethod;
  discount: number;
  total: number;
  soldAt: string;
  createdBy: string;
  voided: boolean;
}

export interface SaleDetail extends SaleSummary {
  /** listPrice: el del producto al registrarla; null si ya no se vendía así */
  lines: (SaleLine & { id: string; listPrice: number | null })[];
}

/** Reintentar con el mismo id no duplica la venta. secondsAgo: hace cuánto se vendió. */
export async function registerSale(businessId: string, sale: SaleDraft, secondsAgo: number): Promise<void> {
  const paid = sale.method === 'credit' ? sale.paid : 0;
  const { error } = await supabase.rpc('register_sale', {
    p_id: sale.id,
    p_business_id: businessId,
    p_customer_id: sale.customerId,
    p_customer_name: sale.newCustomerName,
    p_method: sale.method,
    p_items: sale.lines.map((l) => ({
      product_id: l.productId, presentation: l.presentation, units: l.units, quantity: l.quantity, price: l.price,
    })),
    p_discount: sale.discount,
    p_paid: paid,
    p_paid_method: paid > 0 ? (sale.paidMethod satisfies PaymentMethod) : undefined,
    p_seconds_ago: secondsAgo,
  // Con mala señal una petición puede quedarse colgada: mejor cortar y reintentar
  }).abortSignal(AbortSignal.timeout(20_000));
  if (error) throw error;
}

export async function voidSale(id: string): Promise<void> {
  const { error } = await supabase.rpc('void_sale', { p_id: id });
  if (error) throw error;
}

const COLUMNS = 'id, customer_id, method, discount, total, sold_at, created_by, voided_at';

interface SaleRow {
  id: string; customer_id: string; method: string; discount: number; total: number;
  sold_at: string; created_by: string; voided_at: string | null;
}

const toSummary = (row: SaleRow, customer: string | undefined, seller: string | undefined): SaleSummary => ({
  id: row.id,
  customerName: customer ?? 'Cliente',
  method: row.method as SaleMethod,
  discount: row.discount,
  total: row.total,
  soldAt: row.sold_at,
  createdBy: seller ?? '',
  voided: row.voided_at !== null,
});

/** Las últimas 100 que esta persona puede ver */
export async function listSales(businessId: string): Promise<SaleSummary[]> {
  const [sales, customers, names] = await Promise.all([
    supabase.from('sales').select(COLUMNS).eq('business_id', businessId).order('sold_at', { ascending: false }).limit(100),
    supabase.from('customers').select('id, name').eq('business_id', businessId),
    getTeamNames(businessId),
  ]);
  if (sales.error) throw sales.error;
  if (customers.error) throw customers.error;
  const byId = new Map(customers.data.map((c) => [c.id, c.name]));
  return sales.data.map((s) => toSummary(s, byId.get(s.customer_id), names.get(s.created_by)));
}

/** Todas las ventas entre dos fechas, de la más vieja a la más nueva, para descargarlas */
export async function listSalesBetween(businessId: string, from: Date, to: Date): Promise<ExportedSale[]> {
  const [customers, products, names] = await Promise.all([
    supabase.from('customers').select('id, name').eq('business_id', businessId),
    supabase.from('products').select('id, name').eq('business_id', businessId),
    getTeamNames(businessId),
  ]);
  if (customers.error) throw customers.error;
  if (products.error) throw products.error;
  const customerNames = new Map(customers.data.map((c) => [c.id, c.name]));
  const productNames = new Map(products.data.map((p) => [p.id, p.name]));

  // La base entrega máximo 1000 filas por consulta: se piden por partes
  const PAGE = 500;
  const result: ExportedSale[] = [];
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await supabase.from('sales')
      .select(`${COLUMNS}, sale_items(product_id, presentation, units, quantity, price)`)
      .eq('business_id', businessId).gte('sold_at', from.toISOString()).lt('sold_at', to.toISOString())
      .order('sold_at').order('id').range(start, start + PAGE - 1);
    if (error) throw error;
    result.push(...data.map((s) => ({
      ...toSummary(s, customerNames.get(s.customer_id), names.get(s.created_by)),
      lines: s.sale_items.map((i) => ({
        productId: i.product_id, productName: productNames.get(i.product_id) ?? 'Producto',
        presentation: i.presentation, units: i.units, quantity: i.quantity, price: i.price,
      })),
    })));
    if (data.length < PAGE) return result;
  }
}

/** null si no existe o no se puede ver */
export async function getSale(businessId: string, id: string): Promise<SaleDetail | null> {
  const [sales, items, products, names] = await Promise.all([
    supabase.from('sales').select(COLUMNS).eq('id', id),
    supabase.from('sale_items').select('id, product_id, presentation, units, quantity, price, list_price').eq('sale_id', id),
    supabase.from('products').select('id, name').eq('business_id', businessId),
    getTeamNames(businessId),
  ]);
  if (sales.error) throw sales.error;
  if (items.error) throw items.error;
  if (products.error) throw products.error;
  const sale = sales.data[0];
  if (!sale) return null;
  const customer = await supabase.from('customers').select('name').eq('id', sale.customer_id);
  if (customer.error) throw customer.error;
  const productNames = new Map(products.data.map((p) => [p.id, p.name]));
  return {
    ...toSummary(sale, customer.data[0]?.name, names.get(sale.created_by)),
    lines: items.data.map((i) => ({
      id: i.id, productId: i.product_id, productName: productNames.get(i.product_id) ?? 'Producto',
      presentation: i.presentation, units: i.units, quantity: i.quantity, price: i.price, listPrice: i.list_price,
    })),
  };
}
