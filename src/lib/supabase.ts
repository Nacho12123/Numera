import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';

export const isCloudConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Cliente de Supabase. Es null si el proyecto aún no está configurado:
 * en ese caso el sitio funciona solo como demo local.
 *
 * flowType "pkce": los enlaces de confirmación llegan con ?code= en vez de #token,
 * lo que es compatible con el HashRouter de GitHub Pages.
 */
export const supabase: SupabaseClient | null = isCloudConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('not_configured');
  return supabase;
}

/** URL base del sitio para los enlaces de los correos (confirmación, recuperar contraseña). */
export const siteUrl = () => `${window.location.origin}${window.location.pathname}`;
