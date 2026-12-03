/**
 * Configuración pública del sitio.
 *
 * - CONTACT_EMAIL: correo que recibe las solicitudes de demo.
 * - Supabase: URL del proyecto y clave pública ("anon key"). La clave pública está
 *   pensada para ir en el navegador: la seguridad la dan las políticas RLS de la base
 *   de datos (supabase/migrations). Nunca pongas aquí la clave "service_role".
 *   Se pueden definir como variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.
 */
export const CONTACT_EMAIL = '';
export const GITHUB_URL = 'https://github.com/Nacho12123';

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

/** Versión del texto de consentimiento que acepta el apoderado. */
export const CONSENT_VERSION = '2026-12';
