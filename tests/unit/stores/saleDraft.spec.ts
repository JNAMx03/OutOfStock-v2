// La venta a medias se conserva entre pantallas, pero no entre personas
import { createPinia, setActivePinia } from 'pinia';
import { expect, test, vi } from 'vitest';
import { useSaleDraftStore } from '@/stores/saleDraft';
import { useSessionStore } from '@/stores/session';

vi.mock('@/services/auth');
const usuario = (id: string) => ({ id, email: '', displayName: '', signup: null, mustChangePassword: false });

test('la venta a medias se borra al guardar o al cambiar de persona', () => {
  setActivePinia(createPinia());
  const session = useSessionStore();
  session.user = usuario('ana');
  const draft = useSaleDraftStore();
  const primera = draft.saleId;
  expect(draft.started).toBe(false);

  draft.quantities.x = 2;
  draft.newName = 'Carlos';
  session.user = usuario('ana'); // la sesión se vuelve a consultar: sigue siendo ella
  expect([draft.started, draft.saleId]).toEqual([true, primera]);

  session.user = usuario('laura');
  expect([draft.started, draft.newName, draft.quantities]).toEqual([false, '', {}]);
  expect(draft.saleId).not.toBe(primera);
});
