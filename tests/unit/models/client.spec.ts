// Pruebas de las funciones de clientes / fiados (src/models/Client.ts)
import { describe, expect, test } from 'vitest';
import { formatDebt, hasActiveDebt, isFrequentClient, generateClientId, type Client } from '@/models/Client';

describe('formato de deuda', () => {
  test('sin deuda muestra "Al día"', () => {
    expect(formatDebt(0)).toBe('Al día ✓');
    expect(formatDebt(-500)).toBe('Al día ✓');
  });

  test('menos de mil se muestra completo', () => {
    expect(formatDebt(800)).toBe('$800');
  });

  test('miles se muestran en k', () => {
    expect(formatDebt(3500)).toBe('$4k');
    expect(formatDebt(250000)).toBe('$250k');
  });

  test('millones se muestran en M', () => {
    expect(formatDebt(1000000)).toBe('$1.0M');
    expect(formatDebt(2350000)).toBe('$2.4M');
  });

  test('casi un millón no muestra "$1000k"', () => {
    // Error 3 (Fase 0.10): 999.999 se redondeaba a "$1000k"
    expect(formatDebt(999999)).toBe('$1.0M');
    expect(formatDebt(999499)).toBe('$999k');
  });
});

describe('estado del cliente', () => {
  test('tiene deuda activa si debe algo', () => {
    expect(hasActiveDebt({ totalDebt: 5000 } as Client)).toBe(true);
    expect(hasActiveDebt({ totalDebt: 0 } as Client)).toBe(false);
  });

  test('es frecuente desde 3 compras', () => {
    expect(isFrequentClient({ salesCount: 3 } as Client)).toBe(true);
    expect(isFrequentClient({ salesCount: 2 } as Client)).toBe(false);
  });
});

describe('id de cliente', () => {
  test('usa el teléfono (solo dígitos) si existe', () => {
    expect(generateClientId('Ana', '300 123-4567')).toBe('client-phone-3001234567');
  });

  test('sin teléfono usa el nombre sin tildes ni mayúsculas', () => {
    expect(generateClientId('  José  Pérez ')).toBe('client-name-jose-perez');
  });
});
