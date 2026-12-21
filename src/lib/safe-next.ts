/** Where to send someone after sign-in/sign-up when no `next` is given. */
export const DEFAULT_AFTER_AUTH = "/exam";

/**
 * Returns `next` only if it is a same-site relative path, so `?next=` can't be
 * used to redirect people to another site after they sign in.
 */
export function safeNext(next: string | string[] | null | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return DEFAULT_AFTER_AUTH;
  }
  return value;
}
