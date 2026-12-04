import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

// Supabase's Data API endpoint ends in /rest/v1, but the JS SDK expects
// the project root URL. Normalize this common dashboard copy/paste mistake.
const normalizeProjectUrl = (input: string | undefined): string | null => {
  if (!input) return null;
  try {
    const parsed = new URL(input);
    if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') return null;
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
    const path = parsed.pathname.replace(/\/+$/, '');
    if (path === '/rest/v1' || path === '/auth/v1' || path === '/storage/v1' || path === '') {
      parsed.pathname = '/';
      return parsed.origin;
    }
    return null;
  } catch { return null; }
};
const url = normalizeProjectUrl(rawUrl);

// Never use service_role / sb_secret keys in a browser.
export const configurationError = !url
  ? 'Supabase Project URL is invalid. VITE_SUPABASE_URL must contain the project root, like https://your-project.supabase.co, without /rest/v1.'
  : !key || !key.startsWith('sb_publishable_')
    ? 'Supabase publishable key is missing or invalid. Check VITE_SUPABASE_PUBLISHABLE_KEY.'
    : null;

export const supabase = !configurationError && url && key
  ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;
