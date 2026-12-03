import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-anon-key'),
);

/**
 * Typed Supabase client initialized from Vite environment variables.
 * Returns null if env vars are not configured yet so the app shell never throws on boot.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export interface SupabaseHealthResult {
  configured: boolean;
  reachable: boolean;
  message: string;
}

/**
 * Lightweight connectivity check against Supabase REST endpoint.
 * Real table queries are added in Phase 2.
 */
export async function checkSupabaseConnection(): Promise<SupabaseHealthResult> {
  if (!supabase) {
    return {
      configured: false,
      reachable: false,
      message: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env',
    };
  }

  try {
    const { error, status } = await supabase
      .from('_health_check_placeholder')
      .select('*')
      .limit(1);

    // PGRST205 (404 table not found) means PostgREST is reachable and key was accepted.
    const reachable = !error || error.code === 'PGRST205' || status === 404;
    return {
      configured: true,
      reachable,
      message: reachable
        ? 'Connected to Supabase'
        : `Supabase error (${status}): ${error?.message ?? 'Unknown error'}`,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      message: err instanceof Error ? err.message : 'Network error reaching Supabase',
    };
  }
}
