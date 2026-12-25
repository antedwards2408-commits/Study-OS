import { NextResponse } from "next/server";
import { getPaidWindow } from "@/lib/billing/access";
import { daysUntil } from "@/lib/exam/planner";
import { BATCH, isCronCall, remindersConfigured, sendReminders, type Reminder } from "@/lib/reminders/email";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export const maxDuration = 60;

const DEFAULT_MINUTES = 20;
/** Someone who studied this recently doesn't need a nudge. */
const STUDIED_MS = 12 * 60 * 60 * 1000;

/**
 * Called once a day by Vercel (vercel.json). Emails people with full access who asked for it and
 * haven't studied yet. Each person is marked before the email goes out, so a second call sends nothing twice.
 */
export async function GET(request: Request) {
  if (!isCronCall(request)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  if (!remindersConfigured() || !isAdminConfigured()) return NextResponse.json({ sent: 0, reason: "not configured" });

  const admin = createAdminClient();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  // Vercel may call its own address; the emails need the one people sign in at.
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin =
    process.env.SITE_URL?.replace(/\/$/, "") ?? (domain ? `https://${domain}` : new URL(request.url).origin);
  let sent = 0;
  let failed = 0;

  for (;;) {
    const { data: due, error } = await admin
      .from("learner_settings")
      .select("user_id, language")
      .eq("email_reminders", true)
      .or(`last_reminder_on.is.null,last_reminder_on.lt.${today}`)
      .order("user_id")
      .limit(BATCH);
    if (error) {
      console.error("[reminders] list failed", error.message);
      return NextResponse.json({ error: "Could not read the list", sent }, { status: 500 });
    }
    if (!due || due.length === 0) break;

    // Marks only people nobody else has marked in the meantime, and goes on with those.
    const listed = due.map((d) => d.user_id);
    const mark = () => admin.from("learner_settings").update({ last_reminder_on: today }).in("user_id", listed);
    const marked = await Promise.all([
      mark().is("last_reminder_on", null).select("user_id"),
      mark().lt("last_reminder_on", today).select("user_id"),
    ]);
    const markError = marked.find((m) => m.error)?.error;
    if (markError) {
      console.error("[reminders] mark failed", markError.message);
      return NextResponse.json({ error: "Could not update the list", sent }, { status: 500 });
    }
    const ids = marked.flatMap((m) => (m.data ?? []).map((d) => d.user_id));
    if (ids.length === 0) continue;

    const [profiles, skipped] = await Promise.all([
      admin.from("exam_profiles").select("user_id, exam_date, minutes_per_day, time_zone").in("user_id", ids),
      Promise.all(
        ids.map(async (id) => {
          const { data } = await admin
            .from("attempts")
            .select("id")
            .eq("user_id", id)
            .gte("created_at", new Date(now.getTime() - STUDIED_MS).toISOString())
            .limit(1);
          if ((data ?? []).length > 0) return id;
          // The email leads to the daily plan, which comes with full access.
          const paid = await getPaidWindow(admin, id, now).catch(() => null);
          return paid?.isPaid ? null : id;
        }),
      ),
    ]);
    if (profiles.error) {
      // Without the interview dates, people who are done would get an email too.
      console.error("[reminders] profiles failed", profiles.error.message);
      failed += ids.length;
      continue;
    }
    const done = new Set(skipped);
    const languages = new Map(due.map((d) => [d.user_id, d.language]));
    const reminders = await Promise.all(
      ids
        .filter((id) => !done.has(id))
        .map(async (id): Promise<Reminder | null> => {
          const profile = profiles.data?.find((p) => p.user_id === id);
          const daysLeft = daysUntil(profile?.exam_date ?? null, now, profile?.time_zone ?? undefined);
          if (daysLeft !== null && daysLeft < 0) return null; // the interview is over
          // The address people sign in with; the one in `profiles` is not proven to be theirs.
          const { data } = await admin.auth.admin.getUserById(id);
          const email = data.user?.email;
          if (!email) return null;
          const minutes = profile?.minutes_per_day ?? DEFAULT_MINUTES;
          return { userId: id, email, language: languages.get(id) ?? "en", daysLeft, minutes };
        }),
    );
    const batch = reminders.filter((r) => r !== null);
    if (batch.length === 0) continue;
    try {
      await sendReminders(batch, origin);
      sent += batch.length;
    } catch (err) {
      // They stay marked: a day without a reminder is better than the same one twice.
      failed += batch.length;
      console.error("[reminders] sending failed", err instanceof Error ? err.message : err);
    }
  }
  return NextResponse.json({ sent, failed });
}
