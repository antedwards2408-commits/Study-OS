import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// Service-role Supabase client. Bypasses RLS — use ONLY in trusted server code
// (route handlers, webhooks) and never pass its results to the browser unfiltered.

export function isAdminConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("createAdminClient: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * Client for exam data learners may not touch themselves: answer keys, sessions,
 * attempts and review cards. It skips RLS, so every query must filter by user id.
 * Without the service key it falls back to the user's own client, which works only
 * until migration 0006 has run.
 */
export function trustedClient(userClient: SupabaseClient<Database>): SupabaseClient<Database> {
  if (isAdminConfigured()) return createAdminClient();
  console.warn("[supabase] SUPABASE_SERVICE_ROLE_KEY is not set; exam data uses the learner's own access");
  return userClient;
}
