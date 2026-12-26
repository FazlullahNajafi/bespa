import { createClient } from '@supabase/supabase-js';

/**
 * The same project and the same publishable key the Android app carries.
 *
 * **The `sb_secret_` key must never appear here.** A single-page app serves its own
 * source to everyone who opens it, and that key maps to `service_role`, which bypasses
 * every policy in the database. Anything that genuinely needs it belongs in an edge
 * function. The publishable key is safe in a browser for the same reason it is safe
 * inside an APK: it is only as powerful as the row-level security behind it.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy web/.env.example to web/.env.',
  );
}

export const supabase = createClient(url, key);
