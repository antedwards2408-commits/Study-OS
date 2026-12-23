import { createClient, type AuthError } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

/**
 * Browser client for password resets only. The normal client's links work only in the
 * browser that asked for them; "implicit" links also work when the email is opened on
 * another device. Nothing is stored, so opening a link alone never signs anyone in.
 */
export function createResetClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "password-reset",
      },
    },
  );
}

/** Emails a link to /reset-password. Supabase reports success for unknown addresses too. */
export async function sendPasswordReset(email: string): Promise<AuthError | null> {
  const { error } = await createResetClient().auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  return error;
}

export type ResetLink = { accessToken: string; refreshToken: string; email: string | null };

/** Reads the tokens Supabase puts after the # of a reset link; null if they aren't there. */
export function parseResetLink(hash: string): ResetLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.get("type") !== "recovery" || !accessToken || !refreshToken) return null;
  return { accessToken, refreshToken, email: emailOf(accessToken) };
}

/** The address inside the token, for display only. */
function emailOf(token: string): string | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
    const { email } = JSON.parse(new TextDecoder().decode(bytes)) as { email?: unknown };
    return typeof email === "string" && email ? email : null;
  } catch {
    return null;
  }
}
