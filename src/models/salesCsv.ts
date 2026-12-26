// Archivo de ventas para abrir en Excel: una fila por cada producto vendido.

import { SALE_METHODS, subtotal, type SaleLine, type SaleMethod } from './Sale';

export interface ExportedSale {
  soldAt: string;
  customerName: string;
  method: SaleMethod;
  total: number;
  createdBy: string;
  voided: boolean;
  lines: SaleLine[];
}

const HEADER = ['Fecha', 'Hora', 'Cliente', 'Producto', 'Presentación', 'Cantidad', 'Precio', 'Rebaja', 'Total', 'Pago', 'Vendió', 'Estado'];

function text(value: string): string {
  // Excel ejecuta como fórmula lo que empieza así: el apóstrofo lo deja como texto
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Con coma decimal, como lo espera Excel en español */
const number = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');

const two = (n: number) => String(n).padStart(2, '0');

function rows(sale: ExportedSale): string[] {
  const date = new Date(sale.soldAt);
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  const full = subtotal(sale.lines);
  let left = full - sale.total;
  return sale.lines.map((l, i) => {
    const value = l.quantity * l.price;
    // La rebaja se reparte; la última línea lleva lo que falte, para que la suma sea exacta
    const discount = i === sale.lines.length - 1 ? left : Math.round((full - sale.total) * (value / full));
    left -= discount;
    return [
      day, `${two(date.getHours())}:${two(date.getMinutes())}`, text(sale.customerName), text(l.productName), text(l.presentation),
      number(l.quantity), number(l.price), number(discount),
      // Así la suma de la columna no cuenta lo anulado
      number(sale.voided ? 0 : value - discount),
      SALE_METHODS[sale.method], text(sale.createdBy), sale.voided ? 'Anulada' : '',
    ].join(';');
  });
}

/** Separado por punto y coma, y con la marca que Excel necesita para leer las tildes */
export function salesCsv(sales: ExportedSale[]): string {
  return `\uFEFF${[HEADER.join(';'), ...sales.flatMap(rows)].join('\r\n')}\r\n`;
}
