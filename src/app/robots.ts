import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Only the API is kept out. Pages behind an account send visitors to the sign-in page, and join
 * links say "noindex" themselves, which a crawler has to be able to read.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: `${siteUrl()}/sitemap.xml` };
}
