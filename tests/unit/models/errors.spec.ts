// Mensajes de error para el usuario (src/models/errors.ts)
import { describe, expect, test } from 'vitest';
import { errorMessage } from '@/models/errors';

describe('errorMessage', () => {
  test('traduce errores de Supabase por su código', () => {
    expect(errorMessage({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toContain('contraseña no son correctos');
  });

  test('traduce los errores de nuestras funciones SQL por su mensaje', () => {
    expect(errorMessage({ code: 'P0001', message: 'codigo_invalido' })).toContain('código no existe');
  });

  test('distingue la falta de conexión', () => {
    expect(errorMessage({ name: 'AuthRetryableFetchError', message: '' })).toContain('No hay conexión');
    expect(errorMessage(new TypeError('Failed to fetch'))).toContain('No hay conexión');
  });

  test('nunca muestra un error técnico', () => {
    for (const e of [new Error('duplicate key value'), null, 'x', { code: 5 }]) {
      expect(errorMessage(e)).toBe('Algo salió mal. Inténtalo otra vez.');
    }
  });
});
