import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_PROJECT_URL;

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_PUBLISHABLE_API_KEY;

let browserSupabase: ReturnType<typeof createClient> | null = null;

export function hasRealtimeSupabaseConfig() {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function getRealtimeSupabaseClient() {
  if (!hasRealtimeSupabaseConfig()) {
    return null;
  }

  if (!browserSupabase) {
    browserSupabase = createClient(supabaseUrl!, supabaseAnonKey!);
  }

  return browserSupabase;
}
