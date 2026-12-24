import { NextResponse } from "next/server";
import { z } from "zod";
import { acceptAnswer, readBody, withAuth } from "@/lib/exam/session-service";

const schema = z.object({ questionId: z.guid() });

/** POST /api/exam/sessions/[sessionId]/accept — body { questionId } → { ok }. Counts the learner's answer as correct. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) => {
    const { questionId } = await readBody(request, schema);
    await acceptAnswer(ctx, sessionId, questionId);
    return NextResponse.json({ ok: true });
  });
}
