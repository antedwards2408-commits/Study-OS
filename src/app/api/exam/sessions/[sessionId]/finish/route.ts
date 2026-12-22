import { NextResponse } from "next/server";
import { finishSession, withAuth } from "@/lib/exam/session-service";

/** POST /api/exam/sessions/[sessionId]/finish → session summary (idempotent). */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  return withAuth(async (ctx) => NextResponse.json(await finishSession(ctx, sessionId)));
}
