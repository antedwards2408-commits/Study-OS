import { NextResponse, type NextRequest } from "next/server";
import { validUnsubscribe } from "@/lib/reminders/email";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

/**
 * Turns reminder emails off, from the button on /unsubscribe or the one mail apps show. POST only:
 * mail scanners open every link in an email, and that must not count.
 */
export async function POST(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get("u") ?? "";
  const token = request.nextUrl.searchParams.get("t") ?? "";
  if (!validUnsubscribe(userId, token) || !isAdminConfigured()) {
    return NextResponse.json({ error: "This link is not valid." }, { status: 400 });
  }
  const { error } = await createAdminClient()
    .from("learner_settings")
    .update({ email_reminders: false, updated_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) {
    console.error("[reminders] unsubscribe failed", error.message);
    return NextResponse.json({ error: "That didn't work. Try again." }, { status: 500 });
  }
  // Mail apps with a one-click button must not be redirected (RFC 8058).
  if ((await request.text()).includes("List-Unsubscribe=One-Click")) return NextResponse.json({ ok: true });
  return NextResponse.redirect(new URL("/unsubscribe?done=1", request.nextUrl.origin), 303);
}
