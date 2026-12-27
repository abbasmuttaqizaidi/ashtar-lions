import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_KEY) as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-anon-key',
  {
    db: {
      schema: 'ashtar_lions',
    },
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

/**
 * Converts a username into a deterministic internal email for Supabase Auth
 * so users only ever enter a username and password.
 */
export function usernameToInternalEmail(username: string): string {
  const normalized = normalizeUsername(username);
  return `ashtarlions.member+${normalized}@gmail.com`;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function validateUsername(username: string): string | null {
  const normalized = normalizeUsername(username);
  if (normalized.length < 3) {
    return 'Username must be at least 3 characters.';
  }
  if (normalized.length > 24) {
    return 'Username must be 24 characters or fewer.';
  }
  if (!/^[a-z0-9._-]+$/.test(normalized)) {
    return 'Use only letters, numbers, dots, underscores, or hyphens.';
  }
  return null;
}
