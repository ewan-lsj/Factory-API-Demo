import { config as loadEnv } from "dotenv";
import { z } from "zod";

loadEnv();

const envSchema = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default("0.0.0.0"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsed.data;

export function getSupabaseKey(): string {
  // Prefer publishable/anon keys for the demo: SUPABASE_SECRET_KEY is often stale
  // in Cursor Cloud (see AGENTS.md). Service-role key can be added when refreshed.
  const key =
    config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    config.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    config.SUPABASE_SECRET_KEY;

  if (!key) {
    throw new Error(
      "No Supabase API key found. Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or SUPABASE_SECRET_KEY.",
    );
  }

  return key;
}
