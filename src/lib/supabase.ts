import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config, getSupabaseKey } from "../config.js";

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    client = createClient(config.SUPABASE_URL, getSupabaseKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

export function resetSupabaseClient(): void {
  client = null;
}
