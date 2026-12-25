import { NextResponse, type NextRequest } from "next/server";
import { saveLearnerSettings } from "@/lib/actions/learner";
import { getLang } from "@/lib/i18n/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/**
 * Where Google sign-in and the link in the confirmation email return: trades the one-time code
 * for a session. The code only works in the browser that asked for it, so an email opened on
 * another device confirms the address but can't sign in there: that ends at the sign-in form.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"));
  const code = params.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if ((await getLang()) === "es") await saveLearnerSettings({ language: "es" });
      return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    }
    console.error(`[auth/callback] ${error.message}`);
  }

  const back = new URL("/sign-in", request.nextUrl.origin);
  back.searchParams.set("next", next);
  // Supabase hands out a code only after it has confirmed the address. No code means the link
  // was too old or used before; with Google, that the person cancelled or Google refused.
  if (params.get("from") === "email") back.searchParams.set("email", code ? "confirmed" : "expired");
  else back.searchParams.set("error", "google");
  return NextResponse.redirect(back);
}
