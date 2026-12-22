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
};

function text(error: unknown, field: string): string {
  if (typeof error !== 'object' || error === null) return '';
  const value = (error as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : '';
}

/** true si falló la conexión y no lo que pidió el usuario */
export function isNetworkError(error: unknown): boolean {
  return (
    text(error, 'name') === 'AuthRetryableFetchError' ||
    /failed to fetch|networkerror|load failed|fetch failed/i.test(text(error, 'message'))
  );
}

export function errorMessage(error: unknown): string {
  if (isNetworkError(error)) return 'No hay conexión. Revisa el internet e inténtalo otra vez.';
  return (
    MESSAGES[text(error, 'code')] ??
    MESSAGES[text(error, 'message')] ??
    'Algo salió mal. Inténtalo otra vez.'
  );
}
