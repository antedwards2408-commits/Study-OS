import { NextResponse } from "next/server";
import { daysUntil } from "@/lib/exam/planner";
import { BATCH, isCronCall, remindersConfigured, sendReminders, type Reminder } from "@/lib/reminders/email";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export const maxDuration = 60;

const DEFAULT_MINUTES = 20;
/** Someone who studied this recently doesn't need a nudge. */
const STUDIED_MS = 12 * 60 * 60 * 1000;

/**
 * Called once a day by Vercel (vercel.json). Emails people who asked for it and haven't studied
 * yet. Each person is marked before the email goes out, so a second call sends nothing twice.
 */
export async function GET(request: Request) {
  if (!isCronCall(request)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  if (!remindersConfigured() || !isAdminConfigured()) return NextResponse.json({ sent: 0, reason: "not configured" });

  const admin = createAdminClient();
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const origin = new URL(request.url).origin;
  let sent = 0;
  let failed = 0;

  for (;;) {
    const { data: due, error } = await admin
      .from("learner_settings")
      .select("user_id")
      .eq("email_reminders", true)
      .or(`last_reminder_on.is.null,last_reminder_on.lt.${today}`)
      .order("user_id")
      .limit(BATCH);
    if (error) {
      console.error("[reminders] list failed", error.message);
      return NextResponse.json({ error: "Could not read the list", sent }, { status: 500 });
    }
    if (!due || due.length === 0) break;

    const ids = due.map((d) => d.user_id);
    const { error: markError } = await admin
      .from("learner_settings")
      .update({ last_reminder_on: today })
      .in("user_id", ids);
    if (markError) {
      console.error("[reminders] mark failed", markError.message);
      return NextResponse.json({ error: "Could not update the list", sent }, { status: 500 });
    }

    const [profiles, studied] = await Promise.all([
      admin.from("exam_profiles").select("user_id, exam_date, minutes_per_day, time_zone").in("user_id", ids),
      Promise.all(
        ids.map(async (id) => {
          const { data } = await admin
            .from("attempts")
            .select("id")
            .eq("user_id", id)
            .gte("created_at", new Date(now.getTime() - STUDIED_MS).toISOString())
            .limit(1);
          return (data ?? []).length > 0 ? id : null;
        }),
      ),
    ]);
    const done = new Set(studied);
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
          return email ? { userId: id, email, daysLeft, minutes: profile?.minutes_per_day ?? DEFAULT_MINUTES } : null;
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
