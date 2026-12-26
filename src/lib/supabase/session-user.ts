import "server-only";

import { cache } from "react";
import { verifiedClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { id: string; email: string };

/**
 * Who is signed in, for rendering pages. Checks the session token's signature
 * here instead of asking Supabase each time (see claims.ts), and runs once per
 * request however many components call it. Actions that change an account or
 * money use auth.getUser().
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const claims = await verifiedClaims(supabase);
  return claims && { id: claims.sub, email: claims.email ?? "" };
});
