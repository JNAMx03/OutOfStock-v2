// Venta: lo que se lleva el cliente, cómo paga y las cuentas de la pantalla Vender.

import { METHODS, type PaymentMethod } from './Customer';
import { formatMoney } from './format';
import type { Product } from './Product';

export type SaleMethod = PaymentMethod | 'credit';
export const SALE_METHODS: Record<SaleMethod, string> = { ...METHODS, credit: 'Fiado' };

export interface SaleLine {
  productId: string;
  productName: string;
  presentation: string;
  /** Latas que trae la presentación */
  units: number;
  quantity: number;
  price: number;
}

export interface SaleDraft {
  id: string;
  customerId: string;
  /** Solo si el cliente es nuevo: se crea junto con la venta */
  newCustomerName: string;
  method: SaleMethod;
  lines: SaleLine[];
  /** Rebaja en pesos; solo el dueño */
  discount: number;
  /** Lo que abona al llevarse un fiado */
  paid: number;
  paidMethod: PaymentMethod;
}

/** Arma las líneas a partir de cuántas se marcaron de cada presentación (por id) */
export function toLines(products: Product[], quantities: Record<string, number>): SaleLine[] {
  return products.flatMap((product) => product.presentations
    .filter((p) => p.forSale && (quantities[p.id] ?? 0) > 0)
    .map((p) => ({
      productId: product.id, productName: product.name, presentation: p.name,
      units: p.units, quantity: quantities[p.id] ?? 0, price: p.price ?? 0,
    })));
}

export const subtotal = (lines: SaleLine[]) => lines.reduce((sum, l) => sum + l.quantity * l.price, 0);

/** Latas de un producto que se lleva la venta, sumando sus presentaciones */
export const unitsOf = (lines: SaleLine[], productId: string) =>
  lines.filter((l) => l.productId === productId).reduce((sum, l) => sum + l.quantity * l.units, 0);

/** Devuelve el primer problema de la venta, o '' si está bien */
export function validateSale(sale: SaleDraft, received: number | null): string {
  const total = subtotal(sale.lines) - sale.discount;
  if (!sale.lines.length) return 'Marca qué se lleva.';
  if (!sale.customerId) return 'Escribe quién compra.';
  if (total < 0) return 'La rebaja es mayor que la venta.';
  if (sale.method === 'credit' && total === 0) return 'No hay nada que fiar: el total es $0.';
  if (sale.method === 'credit' && sale.paid >= total) return 'Si paga todo, escoge Efectivo o Transferencia.';
  if (sale.method === 'cash' && received !== null && received < total) return `No alcanza: faltan ${formatMoney(total - received)}.`;
  return '';
}
