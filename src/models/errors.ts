// Traduce los errores de Supabase y de nuestras funciones SQL a mensajes para el usuario.

const MESSAGES: Record<string, string> = {
  // Supabase Auth
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Falta confirmar tu correo. Abre el enlace que te enviamos.',
  email_address_invalid: 'Ese correo no es válido.',
  email_address_not_authorized: 'Por ahora no podemos enviar correos a esa dirección. Pide al dueño que cree tu cuenta.',
  user_already_exists: 'Ya hay una cuenta con ese correo. Inicia sesión.',
  weak_password: 'Esa contraseña es muy débil. Prueba con una más larga.',
  same_password: 'La nueva contraseña debe ser distinta de la anterior.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera un rato y vuelve a intentarlo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
  signup_disabled: 'El registro está cerrado por ahora.',
  otp_expired: 'El enlace ya se usó o venció. Pide uno nuevo.',
  // Funciones SQL (supabase/migrations/)
  sin_sesion: 'Tu sesión terminó. Vuelve a entrar.',
  ya_tiene_negocio: 'Tu cuenta ya pertenece a un negocio.',
  codigo_invalido: 'Ese código no existe, ya se usó o venció. Pide uno nuevo.',
  solo_dueno: 'Solo el dueño puede hacer esto.',
  solo_fundador: 'Solo quien creó el negocio puede quitarle este rol a otro dueño.',
  miembro_inactivo: 'Reactiva a esta persona antes de convertirla en dueña.',
  sin_permiso: 'No tienes permiso para hacer esto. Habla con el dueño.',
  producto_repetido: 'Ya tienes un producto con ese nombre.',
  falta_unidad: 'El producto necesita una presentación de 1 unidad.',
  abono_mayor: 'El abono es mayor que lo que debe el cliente.',
  falta_cliente: 'Escribe quién compra.',
  fiado_de_venta: 'Ese fiado viene de una venta. Anula la venta.',
  fiado_con_abonos: 'El cliente ya abonó a esa deuda. Anula primero el abono.',
  // Función del servidor (supabase/functions/sellers/)
  correo_en_uso: 'Ya hay una cuenta con ese correo. Usa otro, o dale un código a esa persona.',
  correo_invalido: 'Ese correo no es válido.',
  datos_invalidos: 'Revisa los datos: falta algo o no es válido.',
  vendedor_inactivo: 'Reactiva al vendedor antes de cambiarle la clave.',
  cuenta_compartida: 'Esa persona usa su cuenta en otro negocio. Tiene que recuperar la clave ella misma.',
};

function text(error: unknown, field: string): string {
  if (typeof error !== 'object' || error === null) return '';
  const value = (error as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : '';
}

/** true si falló la conexión y no lo que pidió el usuario */
export function isNetworkError(error: unknown): boolean {
  return (
    ['AuthRetryableFetchError', 'FunctionsFetchError'].includes(text(error, 'name')) ||
    /failed to fetch|networkerror|load failed|fetch failed/i.test(text(error, 'message'))
  );
}

/**
 * true si la base entendió lo que se pidió y dijo que no: repetirlo dará lo mismo.
 * P0001: nuestras funciones · 22/23: dato inválido. Lo demás (sin red, sesión
 * vencida, servidor caído) se puede reintentar.
 */
export function isRejected(error: unknown): boolean {
  return /^(P0001|2[23]...)$/.test(text(error, 'code'));
}

export function errorMessage(error: unknown): string {
  if (isNetworkError(error)) return 'No hay conexión. Revisa el internet e inténtalo otra vez.';
  return (
    MESSAGES[text(error, 'code')] ??
    MESSAGES[text(error, 'message')] ??
    'Algo salió mal. Inténtalo otra vez.'
  );
}
