import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  // Con pkce, un enlace con la sesión de otra cuenta no reemplaza la de este navegador.
  { auth: { flowType: 'pkce' } },
)

const MENSAJES: Record<string, string> = {
  '23P01': 'Ese tatuador ya tiene una cita en ese horario.',
  '23505': 'Esa dirección ya está ocupada. Prueba con otra.',
  '23514': 'Revisa los datos: hay un campo con un formato que no se acepta.',
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  email_not_confirmed: 'Falta confirmar tu correo. Abre el mensaje que te enviamos.',
  weak_password: 'Usa una contraseña de al menos 8 caracteres.',
  same_password: 'La nueva contraseña debe ser distinta a la anterior.',
  captcha_failed: 'No pudimos verificar que eres una persona. Recarga la página e intenta de nuevo.',
  over_email_send_rate_limit: 'Pediste varios correos seguidos. Espera unos minutos.',
  over_request_rate_limit: 'Hay demasiados intentos. Espera unos minutos.',
}

/** Los errores que escribimos en la base de datos (P0001) ya vienen en español. */
export function mensajeError(e: { code?: string; message: string }) {
  if (e.code === 'P0001') return e.message
  return MENSAJES[e.code ?? ''] ?? 'No se pudo completar. Revisa tu conexión e intenta de nuevo.'
}
