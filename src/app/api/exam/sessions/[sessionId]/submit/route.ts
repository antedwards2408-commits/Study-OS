import { NextResponse } from "next/server";
import { changesSchema, submitPracticeExam } from "@/lib/exam/practice-exams";
import { readBody, withAuth } from "@/lib/exam/session-service";

/** POST /api/exam/sessions/[sessionId]/submit — body { answers, marks, elapsedMs }, only what changed → { ok }. Submits and scores a practice exam (safe to repeat). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) => {
    await submitPracticeExam(ctx, sessionId, await readBody(request, changesSchema));
    return NextResponse.json({ ok: true });
  });
}
