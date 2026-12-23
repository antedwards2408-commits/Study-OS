import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { id: string; email: string };

/**
 * Who is signed in, for rendering pages. Checks the session token's signature
 * here instead of asking Supabase each time, and runs once per request however
 * many components call it. (Projects on Supabase's old shared-secret keys still
 * make the network call.) Actions that change data or money use auth.getUser().
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});
