import { NextResponse } from "next/server";
import { withAuth } from "@/lib/exam/session-service";
import { interviewTurn } from "@/lib/interview/turn";

/** Listening and answering take a few seconds; more when Groq is busy and another model has to help. */
export const maxDuration = 60;

/**
 * POST /api/interview/turn: one answer in the mock interview, recorded or typed.
 * Form fields: stage, item, repeated, sessionId?, and one of audio, text or skip. See `TurnReply`.
 */
export async function POST(request: Request) {
  return withAuth(async (ctx) => NextResponse.json(await interviewTurn(ctx, request)));
}
