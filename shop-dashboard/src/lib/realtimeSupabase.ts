import { createClient } from '@supabase/supabase-js';

let realtimeClient: ReturnType<typeof createClient> | null = null;

export function getRealtimeSupabaseClient() {
  if (realtimeClient) return realtimeClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_PUBLISHABLE_API_KEY;

  if (!supabaseUrl || !anonKey) {
    return null;
  }

  realtimeClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });

  return realtimeClient;
}
