// Pruebas de las funciones de cálculo de productos (src/models/Product.ts)
import { describe, expect, test } from 'vitest';
import {
  calculateSalePrice,
  calculateProfitMargin,
  calculateProfit,
  hasLowStock,
  isOutOfStock,
  formatPrice,
  validateProductData,
  type Product,
  type CreateProductData,
} from '@/models/Product';

// Producto mínimo para las pruebas de stock
function productWith(stock: number, minStock: number): Product {
  return { stock, minStock } as Product;
}

// Datos válidos de un producto; cada prueba cambia solo lo que necesita
function validData(overrides: Partial<CreateProductData> = {}): CreateProductData {
  return {
    name: 'Cerveza Club Colombia 330ml',
    purchasePrice: 2500,
    salePrice: 3500,
    stock: 30,
    minStock: 12,
    ...overrides,
  } as CreateProductData;
}

describe('precios y márgenes', () => {
  test('precio de venta = costo + margen, redondeado', () => {
    expect(calculateSalePrice(2500, 40)).toBe(3500);
    expect(calculateSalePrice(1000, 33)).toBe(1330);
  });

  test('margen en % a partir de costo y precio', () => {
    expect(calculateProfitMargin(2500, 3500)).toBe(40);
    expect(calculateProfitMargin(4000, 6000)).toBe(50);
  });

  test('margen con costo $0 devuelve 0 en vez de Infinity', () => {
    // Error 1 (Fase 0.10): antes dividía por cero y devolvía Infinity
    expect(calculateProfitMargin(0, 3500)).toBe(0);
    expect(calculateProfitMargin(0, 0)).toBe(0);
  });

  test('ganancia por unidad', () => {
    expect(calculateProfit(2500, 3500)).toBe(1000);
  });
});

describe('stock', () => {
  test('stock bajo cuando está en el mínimo o por debajo', () => {
    expect(hasLowStock(productWith(12, 12))).toBe(true);
    expect(hasLowStock(productWith(5, 12))).toBe(true);
    expect(hasLowStock(productWith(13, 12))).toBe(false);
  });

  test('agotado cuando el stock es 0', () => {
    expect(isOutOfStock(productWith(0, 12))).toBe(true);
    expect(isOutOfStock(productWith(1, 12))).toBe(false);
  });

  test('agotado también cuando el stock quedó negativo', () => {
    // Error 2 (Fase 0.10): con stock −2 decía "no agotado"
    expect(isOutOfStock(productWith(-2, 12))).toBe(true);
  });
});

describe('formato de precio', () => {
  test('usa separador de miles colombiano', () => {
    expect(formatPrice(3500)).toBe('$3.500');
    expect(formatPrice(1250000)).toBe('$1.250.000');
  });
});

describe('validación de producto', () => {
  test('datos correctos no tienen errores', () => {
    expect(validateProductData(validData())).toEqual({ valid: true, errors: [] });
  });

  test('nombre muy corto', () => {
    const r = validateProductData(validData({ name: 'A' }));
    expect(r.valid).toBe(false);
    expect(r.errors).toContain('El nombre debe tener al menos 2 caracteres');
  });

  test('precio de venta menor al costo', () => {
    const r = validateProductData(validData({ salePrice: 2000 }));
    expect(r.errors).toContain('El precio de venta debe ser mayor al precio de compra');
  });

  test('stock negativo', () => {
    const r = validateProductData(validData({ stock: -1 }));
    expect(r.errors).toContain('El stock no puede ser negativo');
  });
});
