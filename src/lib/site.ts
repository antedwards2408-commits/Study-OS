import "server-only";

/**
 * The address people know the site by, for search engines and shared links. On Vercel this is the
 * production domain, so it follows by itself when a domain is added.
 */
export function siteUrl(): string {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return process.env.SITE_URL?.replace(/\/$/, "") ?? (host ? `https://${host}` : "http://localhost:3000");
}

/** Shown on the contact and legal pages once it is set. */
export const supportEmail = (): string | null => process.env.SUPPORT_EMAIL?.trim() || null;
