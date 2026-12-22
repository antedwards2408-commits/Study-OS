import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/** Where Google sign-in returns: trades the one-time code for a session. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const code = params.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    console.error(`[auth/callback] ${error.message}`);
  }

  // No code means the person cancelled, or the provider refused.
  const back = new URL("/sign-in", request.nextUrl.origin);
  back.searchParams.set("next", next);
  back.searchParams.set("error", "google");
  return NextResponse.redirect(back);
}
