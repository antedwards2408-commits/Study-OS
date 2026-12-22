import { NextResponse } from "next/server";
import { nextItem, withAuth } from "@/lib/exam/session-service";

/** GET /api/exam/sessions/[sessionId]/next → { done: false, question, caseStudy, progress } | { done: true } */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) =>
    NextResponse.json(await nextItem(ctx, sessionId), { headers: { "Cache-Control": "no-store" } }),
  );
}
