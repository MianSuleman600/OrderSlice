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

export const supabase = createClient(env.supabase.url, env.supabase.anonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export const supabaseAdmin = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
