// Función del servidor para que el dueño cree cuentas de vendedor y les ponga
// una clave temporal. Vive aquí porque necesita la llave secreta de Supabase,
// que nunca debe estar en la app. Las reglas están en logic.ts.
//
// Desplegar: npx supabase@latest functions deploy sellers --use-api

import { withSupabase } from 'npm:@supabase/server@1';
import { type Backend, handle, Rejected } from './logic.ts';

export default {
  // 'user': solo entra quien tenga una sesión válida; también responde CORS
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    const admin = ctx.supabaseAdmin; // se salta RLS: cada uso pasa antes por logic.ts
    const callerId = ctx.userClaims?.id;
    if (!callerId) return Response.json({ error: 'sin_sesion' }, { status: 401 });

    const backend: Backend = {
      async isOwner(userId, businessId) {
        const { data, error } = await admin.from('members').select('id')
          .eq('user_id', userId).eq('business_id', businessId)
          .eq('role', 'owner').eq('active', true).maybeSingle();
        if (error) throw error;
        return data !== null;
      },
      async findMember(memberId) {
        const { data, error } = await admin.from('members')
          .select('id, user_id, business_id, role, active').eq('id', memberId).maybeSingle();
        if (error) throw error;
        return data && {
          id: data.id, userId: data.user_id, businessId: data.business_id, role: data.role, active: data.active,
        };
      },
      async countOtherBusinesses(userId, businessId) {
        const { data, error } = await admin.from('members').select('id')
          .eq('user_id', userId).neq('business_id', businessId);
        if (error) throw error;
        return data.length;
      },
      async createUser(email, password, displayName) {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true, // el dueño responde por el correo; no se envía nada
          user_metadata: { display_name: displayName, must_change_password: true },
        });
        if (error) {
          if (error.code === 'email_exists' || error.code === 'user_already_exists') throw new Rejected('correo_en_uso');
          if (error.code === 'validation_failed' || error.code === 'email_address_invalid') throw new Rejected('correo_invalido');
          throw error;
        }
        return data.user.id;
      },
      async deleteUser(userId) {
        const { error } = await admin.auth.admin.deleteUser(userId);
        if (error) throw error;
      },
      async insertSeller({ businessId, userId, displayName, permissions }) {
        const { error } = await admin.from('members').insert({
          business_id: businessId, user_id: userId, role: 'seller', display_name: displayName, permissions,
        });
        if (error) throw error;
      },
      async setTemporaryPassword(userId, password) {
        const { error } = await admin.auth.admin.updateUserById(userId, {
          password,
          user_metadata: { must_change_password: true },
        });
        if (error) throw error;
      },
    };

    try {
      const body = await req.json().catch(() => null);
      return Response.json(await handle(callerId, body, backend));
    } catch (error) {
      if (error instanceof Rejected) return Response.json({ error: error.message }, { status: 400 });
      // Sin datos personales ni claves: solo el error, para verlo en los registros de Supabase
      console.error('sellers:', error);
      return Response.json({ error: 'error_interno' }, { status: 500 });
    }
  }),
};
