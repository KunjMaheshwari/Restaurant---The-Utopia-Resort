import { createClient } from '@supabase/supabase-js';

/**
 * Normalizes a Supabase project URL to its bare origin (https://<project>.supabase.co).
 * Strips accidental path suffixes like /rest/v1/ or /auth/v1/ and trailing slashes
 * to prevent PostgREST PGRST125 ("Invalid path specified in request URL") errors.
 */
export const normalizeSupabaseUrl = (raw) => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/(rest|auth|storage)\/v1\/?$/i, '').replace(/\/+$/, '');
  }
};

const supabaseUrl = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const supabaseAnonKey = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = () => Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Official Supabase browser client for the Admin Console using ONLY the public anon key.
 * Role authorization is ALWAYS enforced server-side against admin_users.
 */
export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;
