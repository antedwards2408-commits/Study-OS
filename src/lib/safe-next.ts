/** Where to send someone after sign-in/sign-up when no `next` is given. */
export const DEFAULT_AFTER_AUTH = "/start";

/**
 * Returns `next` only if it is a same-site relative path, so `?next=` can't be
 * used to redirect people to another site after they sign in.
 */
export function safeNext(next: string | string[] | null | undefined): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return DEFAULT_AFTER_AUTH;
  }
  // Judge the address as a browser would read it: "/\t/site" and "/.//site"
  // both end up as "//site", which leaves this site.
  const base = "http://same.site";
  if (!URL.canParse(value, base)) return DEFAULT_AFTER_AUTH;
  const url = new URL(value, base);
  if (url.origin !== base || url.pathname.startsWith("//")) return DEFAULT_AFTER_AUTH;
  return value;
}
