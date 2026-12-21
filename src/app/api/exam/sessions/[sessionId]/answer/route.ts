import { NextResponse } from "next/server";
import { answerItem, answerSchema, readBody, withAuth } from "@/lib/exam/session-service";

/** POST /api/exam/sessions/[sessionId]/answer — body { questionId, response, timeMs } → { correct, partialScore, reveal, progress } */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) => {
    const body = await readBody(request, answerSchema);
    return NextResponse.json(await answerItem(ctx, sessionId, body));
  });
}
