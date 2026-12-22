// Envío de formularios: evita el doble toque, muestra "cargando" y traduce el error.

import { ref } from 'vue';
import { errorMessage } from '@/models/errors';

export function useSubmit() {
  const loading = ref(false);
  const error = ref('');

  /** Devuelve true si la acción terminó bien. */
  async function submit(action: () => Promise<unknown>): Promise<boolean> {
    if (loading.value) return false;
    loading.value = true;
    error.value = '';
    try {
      await action();
      return true;
    } catch (e) {
      console.warn(e);
      error.value = errorMessage(e);
      return false;
    } finally {
      loading.value = false;
    }
  }

  return { loading, error, submit };
}
