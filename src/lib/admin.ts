import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * A service-role Supabase client for the dev dashboard's writes (image reports). Server only:
 * the key bypasses row level security. Null when SUPABASE_SERVICE_ROLE_KEY isn't set.
 */
let client: SupabaseClient | null = null;
export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || url.includes("your-project-ref")) return null;
  return (client ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }));
}
