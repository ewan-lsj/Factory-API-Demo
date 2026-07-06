import 'dotenv/config';

export interface EnvConfig {
  supabaseUrl: string;
  supabaseKey: string;
  port: number;
  host: string;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function resolveSupabaseKey(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    ''
  );
}

export function loadEnv(): EnvConfig {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error('Missing required environment variable: SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL');
  }

  const supabaseKey = resolveSupabaseKey();
  if (!supabaseKey) {
    throw new Error(
      'Missing required Supabase key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_ANON_KEY, or VITE_SUPABASE_PUBLISHABLE_KEY',
    );
  }

  return {
    supabaseUrl,
    supabaseKey,
    port: Number(process.env.PORT ?? 3000),
    host: process.env.HOST ?? '0.0.0.0',
  };
}

export const env = loadEnv();
