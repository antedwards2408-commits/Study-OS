import { NextResponse } from "next/server";
import { createSession, createSessionSchema, readBody, withAuth } from "@/lib/exam/session-service";

/** POST /api/exam/sessions — body { mode, categoryId? } → 201 { sessionId } */
export async function POST(request: Request) {
  return withAuth(async (ctx) => {
    const body = await readBody(request, createSessionSchema);
    const result = await createSession(ctx, body);
    return NextResponse.json(result, { status: 201 });
  });
}
