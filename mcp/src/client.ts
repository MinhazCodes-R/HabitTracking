import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

export interface ClientConfig {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  HABIT_EMAIL?: string;
  HABIT_PASSWORD?: string;
}

// Set by the entry point: the stdio server passes process.env (after loading .env files),
// the Worker passes its bindings. VITE_ names are accepted so the repo .env works as-is.
let config: ClientConfig = {};
export function configureClient(env: ClientConfig & { VITE_SUPABASE_URL?: string; VITE_SUPABASE_ANON_KEY?: string }) {
  config = {
    SUPABASE_URL: env.SUPABASE_URL ?? env.VITE_SUPABASE_URL,
    SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY,
    HABIT_EMAIL: env.HABIT_EMAIL,
    HABIT_PASSWORD: env.HABIT_PASSWORD,
  };
}

let client: SupabaseClient | null = null;
let user: User | null = null;
let signIn: Promise<void> | null = null;

/**
 * The signed-in client and user. We authenticate with the anon key as a normal user rather
 * than a service-role key, so every query stays behind row-level security — the server
 * cannot reach rows that aren't yours even if a tool asks it to.
 */
export async function getSession(): Promise<{ db: SupabaseClient; user: User }> {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anonKey, HABIT_EMAIL: email, HABIT_PASSWORD: password } = config;
  if (!url || !anonKey) {
    throw new Error(
      'Missing SUPABASE_URL / SUPABASE_ANON_KEY (or VITE_ equivalents in the repo .env).',
    );
  }
  if (!email || !password) {
    throw new Error('Missing HABIT_EMAIL / HABIT_PASSWORD (mcp/.env locally, Worker secrets on Cloudflare).');
  }

  // Sign in once per process/isolate and reuse; concurrent tool calls await the same promise.
  signIn ??= (async () => {
    client ??= createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: true },
    });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`Supabase sign-in failed: ${error.message}`);
    user = data.user;
  })();

  try {
    await signIn;
  } catch (err) {
    signIn = null; // let the next call retry rather than caching the failure forever
    throw err;
  }

  return { db: client!, user: user! };
}

/**
 * Unwrap a PostgREST result, turning its error into a thrown Error. When `error` is null
 * PostgREST always returns data, so the non-null assertion is safe.
 */
export function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
