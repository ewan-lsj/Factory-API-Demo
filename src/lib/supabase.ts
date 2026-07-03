import { createClient, SupabaseClient } from "@supabase/supabase-js";

let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (supabaseClient) {
    return supabaseClient;
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  }

  supabaseClient = createClient(url, key);
  return supabaseClient;
}

/** Reset client — used in tests. */
export function resetSupabaseClient(): void {
  supabaseClient = null;
}

/** Inject a mock client — used in tests. */
export function setSupabaseClient(client: SupabaseClient): void {
  supabaseClient = client;
}
