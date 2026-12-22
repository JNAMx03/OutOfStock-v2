// Pruebas de las funciones de cálculo de ventas (src/models/Sale.ts)
import { describe, expect, test } from 'vitest';
import {
  calculateItemSubtotal,
  calculateSaleTotal,
  calculateItemProfit,
  calculateSaleProfit,
  isSalePaid,
  hasPendingDebt,
  generateSaleNumber,
  createSaleItemFromProduct,
  validateSaleData,
  type CreateSaleData,
  type Sale,
  type SaleItem,
} from '@/models/Sale';

describe('totales', () => {
  test('subtotal = cantidad × precio', () => {
    expect(calculateItemSubtotal(6, 3500)).toBe(21000);
  });

  test('total = subtotal + impuesto − descuento', () => {
    expect(calculateSaleTotal(21000)).toBe(21000);
    expect(calculateSaleTotal(21000, 0, 1000)).toBe(20000);
    expect(calculateSaleTotal(10000, 1900, 0)).toBe(11900);
  });
});

describe('ganancias', () => {
  test('ganancia de un item', () => {
    expect(calculateItemProfit(6, 3500, 2500)).toBe(6000);
  });

  test('ganancia de una venta con varios items', () => {
    const items: SaleItem[] = [
      { productId: 'a', productName: 'A', quantity: 6, unitPrice: 3500, subtotal: 21000, purchasePrice: 2500 },
      { productId: 'b', productName: 'B', quantity: 1, unitPrice: 6000, subtotal: 6000, purchasePrice: 4000 },
    ];
    expect(calculateSaleProfit(items)).toBe(8000);
  });

  test('venta sin items no tiene ganancia', () => {
    expect(calculateSaleProfit([])).toBe(0);
  });
});

describe('estado de pago', () => {
  test('pagada cuando no debe nada', () => {
    const sale = { amountDue: 0 } as Sale;
    expect(isSalePaid(sale)).toBe(true);
    expect(hasPendingDebt(sale)).toBe(false);
  });

  test('con deuda cuando queda saldo', () => {
    const sale = { amountDue: 5000 } as Sale;
    expect(isSalePaid(sale)).toBe(false);
    expect(hasPendingDebt(sale)).toBe(true);
  });
});

describe('número de venta', () => {
  test('incrementa el consecutivo con 4 dígitos', () => {
    expect(generateSaleNumber('V-0001')).toBe('V-0002');
    expect(generateSaleNumber('V-0099')).toBe('V-0100');
  });

  test('empieza en V-0001 si no hay número previo válido', () => {
    expect(generateSaleNumber('')).toBe('V-0001');
  });
});

describe('validación de venta', () => {
  test('venta sin lista de items devuelve error en vez de romperse', () => {
    // Error 4 (Fase 0.10): antes lanzaba "Cannot read properties of undefined (reading 'forEach')"
    const r = validateSaleData({ items: undefined, amountPaid: 0, customer: { name: 'Ana' } } as unknown as CreateSaleData);
    expect(r.valid).toBe(false);
    expect(r.errors).toContain('Debe agregar al menos un producto');
  });

  test('cantidad 0 no es válida', () => {
    const r = validateSaleData({
      items: [{ productId: 'p1', quantity: 0, unitPrice: 3500 }],
      amountPaid: 0,
      customer: { name: 'Ana' },
    } as unknown as CreateSaleData);
    expect(r.errors).toContain('La cantidad del producto 1 debe ser mayor a 0');
  });
});

describe('item desde producto', () => {
  test('copia nombre, precio y costo del producto', () => {
    const product = { id: 'p1', name: 'Coca-Cola 2L', salePrice: 6000, purchasePrice: 4000 };
    expect(createSaleItemFromProduct(product, 2)).toEqual({
      productId: 'p1',
      productName: 'Coca-Cola 2L',
      quantity: 2,
      unitPrice: 6000,
      subtotal: 12000,
      purchasePrice: 4000,
    });
  });
});
