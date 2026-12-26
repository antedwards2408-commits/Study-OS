import type { JwtPayload, SupabaseClient } from "@supabase/supabase-js";

const KEEP_MS = 60_000;
const MAX_KEPT = 1000;

/** On `globalThis`, because the proxy and the pages can each have their own copy of this file. */
const store = globalThis as typeof globalThis & { __claims?: Map<string, { until: number; claims: JwtPayload }> };
const kept = (store.__claims ??= new Map());

/**
 * What the visitor's session token says, once it has been checked. Null when signed out.
 *
 * Projects on Supabase's old shared-secret keys have to ask Supabase about every token, which can
 * take longer than the rest of the page. So a token that was found good is trusted for a minute,
 * but never past its own end. Someone signed out everywhere can therefore go on for up to a
 * minute; what changes an account or money asks Supabase each time with auth.getUser().
 */
export async function verifiedClaims(supabase: Pick<SupabaseClient, "auth">): Promise<JwtPayload | null> {
  // Refreshes an expired session.
  const { data: current } = await supabase.auth.getSession();
  const token = current.session?.access_token;
  if (!token) return null;
  const known = kept.get(token);
  if (known && known.until > Date.now()) return known.claims;

  const { data } = await supabase.auth.getClaims(token);
  if (!data) {
    kept.delete(token);
    return null;
  }
  if (kept.size >= MAX_KEPT) kept.clear();
  kept.set(token, { until: Math.min(Date.now() + KEEP_MS, data.claims.exp * 1000), claims: data.claims });
  return data.claims;
}
