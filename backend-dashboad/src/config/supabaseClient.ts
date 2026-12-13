// src/config/supabaseClient.ts
//
// TWO clients - never mix them up:
//
//  supabase      anon/public key  -> signInWithPassword, refreshSession
//                                   Used for operations the USER initiates.
//
//  supabaseAdmin service-role key -> createUser, updateUserById, getUser(token),
//                                   getUserById, signOut(userId)
//                                   Bypasses RLS - NEVER expose to client.

import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

/**
 * Create an isolated anon client for a single operation.
 *
 * Use this whenever a password must be verified with signInWithPassword():
 * the shared `supabase` client keeps its session in memory, so concurrent
 * requests would race and leave a live session behind. The caller must
 * sign the verifier out when it is done.
 */
export function createAnonClient(accessToken?: string) {
  return createClient(env.supabase.url, env.supabase.anonKey, {
    ...(accessToken ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } } : {}),
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export const supabase = createAnonClient();

export const supabaseAdmin = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
