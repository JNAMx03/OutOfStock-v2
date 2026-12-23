// Cliente único de Supabase. Solo los archivos de services/ lo importan.

import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env.local (ver .env.example)');
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    // El enlace del correo puede abrirse en otro navegador (el que trae la app de
    // correo). 'pkce' solo funciona en el navegador donde se hizo el registro.
    flowType: 'implicit',
  },
});
