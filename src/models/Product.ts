// Producto con sus presentaciones. Todo se cuenta en unidades (latas);
// sixpack y paca son formas de comprar o vender un grupo de unidades.

import { daysSince } from './format';

export interface Presentation {
  id: string;
  name: string;
  units: number;
  price: number | null;
  forSale: boolean;
  forPurchase: boolean;
}

export interface Product {
  id: string;
  name: string;
  /** Avisar con estas unidades o menos; 0 = sin aviso */
  minUnits: number;
  active: boolean;
  /** De la más grande a la más pequeña */
  presentations: Presentation[];
}

export interface StockedProduct extends Product {
  units: number;
  lastCountAt: string | null;
  createdAt: string;
  /** Costo promedio por unidad; null si no hay compras o no se tiene permiso */
  averageCost: number | null;
}

/** Cada cuántos días conviene contar */
export const COUNT_EVERY_DAYS = 7;

export const bySize = (a: { units: number }, b: { units: number }) => b.units - a.units;

/** Con qué empieza un producto nuevo */
export function defaultPresentations(): Presentation[] {
  const make = (name: string, units: number, forSale: boolean, forPurchase: boolean): Presentation =>
    ({ id: crypto.randomUUID(), name, units, price: null, forSale, forPurchase });
  return [make('Paca', 24, false, true), make('Sixpack', 6, true, true), make('Lata', 1, false, false)];
}

export function plural(name: string, count: number): string {
  if (count === 1 || /[sx]$/i.test(name)) return name;
  if (/z$/i.test(name)) return `${name.slice(0, -1)}ces`;
  return /[aeiouáéók]$/i.test(name) ? `${name}s` : `${name}es`;
}

const quantity = (count: number, name: string) => `${count} ${plural(name, count).toLowerCase()}`;

/** 75 latas → "3 pacas y 3 latas" */
export function describeUnits(units: number, presentations: Presentation[]): string {
  const parts: string[] = [];
  let rest = Math.abs(units);
  for (const p of [...presentations].sort(bySize)) {
    const count = Math.floor(rest / p.units);
    if (count > 0) parts.push(quantity(count, p.name));
    rest -= count * p.units;
  }
  if (!parts.length) return quantity(0, [...presentations].sort(bySize).at(-1)?.name ?? 'unidad');
  const last = parts.pop();
  const text = parts.length ? `${parts.join(', ')} y ${last}` : String(last);
  return units < 0 ? `-${text}` : text;
}

/** Lo que queda en la presentación base: 75 latas → "12 sixpacks". '' si no aporta nada. */
export function describeForSale(product: Product, units: number): string {
  const main = mainPresentation(product);
  if (!main || main.units === 1 || units < main.units) return '';
  const text = quantity(Math.trunc(units / main.units), main.name);
  return text === describeUnits(units, product.presentations) ? '' : text;
}

/** La presentación más pequeña que se vende: su precio es el "precio base" */
export function mainPresentation(product: Product): Presentation | undefined {
  return product.presentations.filter((p) => p.forSale).sort(bySize).at(-1);
}

export function isLow(product: StockedProduct): boolean {
  return product.active && product.minUnits > 0 && product.units <= product.minUnits;
}

/** Pasó una semana sin contarlo (o desde que se creó, si nunca se ha contado) */
export function needsCount(product: StockedProduct, now?: Date): boolean {
  return product.active && daysSince(product.lastCountAt ?? product.createdAt, now) >= COUNT_EVERY_DAYS;
}

/** Ganancia de vender una presentación, o null si falta el precio o el costo */
export function profitOf(presentation: Presentation, averageCost: number | null): number | null {
  if (presentation.price === null || averageCost === null) return null;
  return Math.round(presentation.price - averageCost * presentation.units);
}

/** Devuelve el primer problema del producto, o '' si está bien */
export function validateProduct(product: Product): string {
  const list = product.presentations;
  if (!product.name.trim()) return 'Escribe el nombre del producto.';
  if (!Number.isInteger(product.minUnits) || product.minUnits < 0) return 'El mínimo no es válido.';
  if (list.some((p) => !p.name.trim())) return 'Todas las presentaciones necesitan un nombre.';
  if (list.some((p) => !Number.isInteger(p.units) || p.units < 1)) return 'Escribe cuántas unidades trae cada presentación.';
  if (new Set(list.map((p) => p.units)).size < list.length) return 'Hay dos presentaciones con la misma cantidad de unidades.';
  if (!list.some((p) => p.units === 1)) return 'Falta una presentación de 1 unidad, por ejemplo Lata.';
  const unpriced = list.find((p) => p.forSale && !(p.price !== null && p.price > 0));
  if (unpriced) return `Escribe el precio de ${unpriced.name.trim()}.`;
  return '';
}
