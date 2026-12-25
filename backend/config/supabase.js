import { createClient } from '@supabase/supabase-js';
import { sanitizeEnvValue } from './env.js';

let anonClient = null;
let serviceRoleClient = null;

export const getSupabaseConfig = () => {
  const url = sanitizeEnvValue(process.env.SUPABASE_URL);
  const anonKey = sanitizeEnvValue(process.env.SUPABASE_ANON_KEY);
  const serviceRoleKey = sanitizeEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return {
    url,
    anonKey,
    serviceRoleKey,
    configured: Boolean(url && (anonKey || serviceRoleKey)),
    serviceRoleConfigured: Boolean(url && serviceRoleKey),
  };
};

/**
 * Returns a backend Supabase client using the anon key (for validating user access tokens).
 * Lazy-initialized so startup does not fail while running in MongoDB compatibility mode.
 */
export const getSupabaseAnonClient = () => {
  if (anonClient) return anonClient;
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;
  anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return anonClient;
};

/**
 * Returns a backend-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * NEVER expose this key or client to frontends. Always enforce explicit authorization checks.
 */
export const getSupabaseServiceClient = () => {
  if (serviceRoleClient) return serviceRoleClient;
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) return null;
  serviceRoleClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return serviceRoleClient;
};

export const resetSupabaseClientsForTest = () => {
  anonClient = null;
  serviceRoleClient = null;
};
