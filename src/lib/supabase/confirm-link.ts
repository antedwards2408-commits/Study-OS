/**
 * Where the link in the confirmation email leads, for the browser that asks for it. If Supabase
 * doesn't allow this address it uses its own "Site URL", the home page; proxy.ts passes that on.
 */
export const confirmLink = (next: string): string =>
  `${window.location.origin}/auth/callback?from=email&next=${encodeURIComponent(next)}`;
