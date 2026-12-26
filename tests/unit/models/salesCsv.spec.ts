import { expect, test } from 'vitest';
import { salesCsv, type ExportedSale } from '@/models/salesCsv';

const linea = (productName: string, quantity: number, price = 18000) =>
  ({ productId: productName, productName, presentation: 'Sixpack', units: 6, quantity, price });
const venta = (extra: Partial<ExportedSale> = {}): ExportedSale => ({
  soldAt: new Date(2026, 11, 5, 9, 7).toISOString(), customerName: 'Carlos casa 12', method: 'cash',
  total: 36000, createdBy: 'Ana', voided: false, lines: [linea('Poker', 2)], ...extra,
});
const filas = (...ventas: ExportedSale[]) => salesCsv(ventas).split('\r\n').slice(1, -1).map((f) => f.split(';'));

test('una fila por producto, con tildes y separador para Excel', () => {
  const csv = salesCsv([venta()]);
  expect(csv.startsWith('\uFEFFFecha;Hora;Cliente;Producto;Presentación;')).toBe(true);
  expect(filas(venta())).toEqual([
    ['2026-12-05', '09:07', 'Carlos casa 12', 'Poker', 'Sixpack', '2', '18000', '0', '36000', 'Efectivo', 'Ana', '']]);
});

test('reparte la rebaja sin perder pesos', () => {
  const lista = filas(venta({ total: 53000, lines: [linea('Poker', 1), linea('Águila', 1), linea('Andina', 1)] }));
  expect(lista.map((f) => Number(f[7]))).toEqual([333, 333, 334]);
  expect(lista.reduce((n, f) => n + Number(f[8]), 0)).toBe(53000);
});

test('lo anulado sale marcado y no suma', () => {
  const [fila] = filas(venta({ voided: true, method: 'credit' }));
  expect([fila?.[8], fila?.[9], fila?.[11]]).toEqual(['0', 'Fiado', 'Anulada']);
});

test('un nombre no puede dañar el archivo ni volverse fórmula', () => {
  expect(salesCsv([venta({ customerName: 'Ana; la "mona"' })])).toContain(';"Ana; la ""mona""";');
  expect(salesCsv([venta({ customerName: '=1+1' })])).toContain(";'=1+1;");
  expect(salesCsv([venta({ customerName: '@casa' })])).toContain(";'@casa;");
});

test('usa coma decimal', () => {
  expect(filas(venta({ total: 1000.5, lines: [linea('Poker', 1, 1000.5)] }))[0]?.[8]).toBe('1000,5');
});
