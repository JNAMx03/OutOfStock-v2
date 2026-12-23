// A dónde puede entrar cada quien (src/router/access.ts)
import { describe, expect, test } from 'vitest';
import { redirectFor } from '@/router/access';

describe('redirectFor', () => {
  test.each([
    // acceso de la página, estado, destino (null = pasa)
    ['member', 'guest', 'Login'],
    ['member', 'unknown', 'Onboarding'],
    ['member', 'no-business', 'Onboarding'],
    ['member', 'disabled', 'Onboarding'],
    ['member', 'member', null],
    ['guest', 'guest', null],
    ['guest', 'member', 'Home'],
    ['guest', 'no-business', 'Onboarding'],
    ['onboarding', 'guest', 'Login'],
    ['onboarding', 'disabled', null],
    ['onboarding', 'member', 'Home'],
    ['member', 'temporary-password', 'NewPassword'],
    ['guest', 'temporary-password', 'NewPassword'],
    ['session', 'temporary-password', null],
    ['session', 'guest', 'Login'],
    ['session', 'no-business', null],
  ] as const)('página "%s" con estado "%s" → %s', (access, status, expected) => {
    expect(redirectFor(access, status)).toBe(expected);
  });
});
