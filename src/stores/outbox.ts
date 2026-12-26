// Ventas por subir: guarda en el celular, intenta subir y avisa en pantalla.

import { computed, ref, watch } from 'vue';
import { defineStore } from 'pinia';
import { deletePendingSale, listPendingSales, putPendingSale } from '@/db/database';
import type { PendingSale } from '@/models/PendingSale';
import { pushSales } from '@/sync/pushSales';
import { useSessionStore } from './session';

const RETRY_MS = 30_000;

export const useOutboxStore = defineStore('outbox', () => {
  const session = useSessionStore();
  const sales = ref<PendingSale[]>([]);
  const waiting = computed(() => sales.value.filter((s) => !s.error));
  const rejected = computed(() => sales.value.filter((s) => s.error));

  async function reload(): Promise<void> {
    const id = session.user?.id;
    const rows = id ? await listPendingSales(id) : [];
    if (session.user?.id === id) sales.value = rows;
  }

  let running: Promise<void> | null = null;
  let again = false;

  async function push(): Promise<void> {
    try {
      while (again) {
        again = false;
        const id = session.user?.id;
        if (!id || session.status !== 'member' || !navigator.onLine) return;
        await pushSales(id, () => session.user?.id === id);
        await reload();
      }
    } catch (error) {
      console.warn('No se pudieron revisar las ventas por subir', error);
    }
  }

  /** Sube lo que se pueda. Nunca hay dos subidas a la vez. */
  function flush(): Promise<void> {
    again = true;
    // finally() corre siempre después de esta asignación, aunque push() no espere nada
    running ??= push().finally(() => {
      running = null;
      if (again) void flush(); // la pidieron justo cuando estaba terminando
    });
    return running;
  }

  /** Queda guardada en el celular al terminar; la subida sigue por detrás. */
  async function add(sale: PendingSale): Promise<void> {
    await putPendingSale(sale);
    await reload();
    // Pide al navegador no borrar estos datos si al celular le falta espacio
    void navigator.storage?.persist?.().catch(() => undefined);
    void flush();
  }

  async function retry(sale: PendingSale): Promise<void> {
    await putPendingSale({ ...sale, error: '' });
    await reload();
    await flush();
  }

  /** Solo para las que la base rechazó: las otras quizá ya llegaron */
  async function discard(sale: PendingSale): Promise<void> {
    if (!sale.error) return;
    await deletePendingSale(sale.id);
    await reload();
  }

  /** Se llama una vez, al abrir la app */
  function start(): void {
    watch(() => [session.user?.id, session.status], () => {
      reload().then(flush).catch((error: unknown) => console.warn('No se pudo leer el celular', error));
    }, { immediate: true });
    window.addEventListener('online', () => void flush());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void flush();
    });
    // "Con señal" no siempre es "con internet": insistir mientras falte algo
    window.setInterval(() => { if (waiting.value.length) void flush(); }, RETRY_MS);
  }

  return { sales, waiting, rejected, add, retry, discard, flush, start };
});
