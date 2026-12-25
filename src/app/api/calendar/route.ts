import { NextResponse } from "next/server";
import { withAuth } from "@/lib/exam/session-service";
import { localDateString } from "@/lib/exam/planner";
import { getExamProfile } from "@/lib/exam/queries";
import { getT } from "@/lib/i18n/server";
import { studyCalendar } from "@/lib/reminders/calendar";

const DEFAULT_MINUTES = 20;

/** GET /api/calendar: the learner's study slots and interview day as a calendar file. */
export async function GET(request: Request) {
  return withAuth(async ({ supabase, user }) => {
    const profile = await getExamProfile(supabase, user.id);
    const now = new Date();
    const file = studyCalendar({
      userId: user.id,
      today: localDateString(now, profile?.time_zone ?? undefined),
      examDate: profile?.exam_date ?? null,
      minutes: profile?.minutes_per_day ?? DEFAULT_MINUTES,
      url: new URL(request.url).origin,
      now,
      t: await getT(),
    });
    return new NextResponse(file, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="study-plan.ics"',
        "Cache-Control": "private, no-store",
      },
    });
  });
}
