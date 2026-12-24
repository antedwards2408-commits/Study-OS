import { NextResponse } from "next/server";
import { changesSchema, getDraft, saveDraft } from "@/lib/exam/practice-exams";
import { readBody, withAuth } from "@/lib/exam/session-service";

/** GET /api/exam/sessions/[sessionId]/draft → { finished, draft, marked, elapsedMs }. The learner's own answers so far. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) => NextResponse.json(await getDraft(ctx, sessionId)));
}

/** POST /api/exam/sessions/[sessionId]/draft — body { answers, marks, elapsedMs }, only what changed → { ok }. Saves a practice exam's answers. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) => {
    await saveDraft(ctx, sessionId, await readBody(request, changesSchema));
    return NextResponse.json({ ok: true });
  });
}
