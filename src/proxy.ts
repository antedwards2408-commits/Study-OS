import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { safeNext } from "@/lib/safe-next";
import { verifiedClaims } from "@/lib/supabase/claims";

const PUBLIC_PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
  "/pricing",
  "/try",
  "/billing/success",
  "/groups",
  "/contact",
  "/privacy",
  "/terms",
  "/refunds",
  "/account-deleted",
  "/civics-questions",
  "/robots.txt",
  "/sitemap.xml",
  // Paddle calls this without a session; the route verifies its own signature.
  "/api/billing/webhook",
  // Vercel's daily call; the route checks the cron secret.
  "/api/cron/reminders",
  // Adds one to the daily visitor totals.
  "/api/visit",
  // From reminder emails; the link itself is signed.
  "/unsubscribe",
  "/api/unsubscribe",
];

/** Every page below these is public too. */
const PUBLIC_FOLDERS = ["/civics-questions/", "/join/"];

export async function proxy(request: NextRequest) {
  // Supabase sends people to the home page when it doesn't know our callback address. Without
  // this they would see "Start free" again after confirming their email.
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("error_code"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    url.searchParams.set("from", "email");
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Refreshes an expired session, then checks the token's signature here rather
  // than calling Supabase before every page.
  // A malformed token can throw; treat it as signed out.
  const user = await verifiedClaims(supabase).catch(() => null);

  const isPublic = PUBLIC_PATHS.includes(pathname) || PUBLIC_FOLDERS.some((folder) => pathname.startsWith(folder));

  if (!user && !isPublic) {
    // fetch() follows redirects silently, so an API call would get the
    // sign-in HTML with a 200 - return a real 401 for API routes instead.
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "You're signed out - sign in again and retry." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (user && (request.nextUrl.pathname === "/sign-in" || request.nextUrl.pathname === "/sign-up")) {
    const target = safeNext(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(target, request.url));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
