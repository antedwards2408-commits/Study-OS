import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";
import { AIError } from "@/lib/ai/groq";
import { takeAiUse } from "@/lib/ai/limit";
import { isSigned, officerVoice } from "@/lib/ai/voice";
import { getPaidWindow } from "@/lib/billing/access";
import { getLiveQuestion } from "@/lib/exam/queries";
import { ApiError, type AuthedContext } from "@/lib/exam/session-service";
import { questionOfLine, textOfLine } from "./lines";

async function recording(text: string, keep: boolean): Promise<NextResponse> {
  try {
    const audio = await officerVoice(text, { keep });
    return new NextResponse(new Uint8Array(audio), { headers: { "Content-Type": "audio/wav" } });
  } catch (err) {
    if (!(err instanceof AIError)) console.error("[interview] voice failed", err instanceof Error ? err.name : "");
    throw new ApiError(503, "The officer's voice is not available right now.");
  }
}

async function requirePaid(ctx: AuthedContext) {
  if (!(await getPaidWindow(ctx.supabase, ctx.user.id)).isPaid) {
    throw new ApiError(402, "The mock interview comes with full access.");
  }
}

/** A line of the script or an official civics question. */
export async function knownLine(ctx: AuthedContext, id: string): Promise<NextResponse> {
  await requirePaid(ctx);
  let text = textOfLine(id);
  const questionId = z.guid().safeParse(questionOfLine(id));
  if (!text && questionId.success) text = (await getLiveQuestion(ctx.trusted, questionId.data))?.stem;
  if (!text) throw new ApiError(404, "Unknown line");
  return recording(text, true);
}

export const writtenLineSchema = z.object({ text: z.string().min(1).max(400), signature: z.string().max(100) });

/** Something the AI officer wrote for this learner a moment ago. */
export async function writtenLine(
  ctx: AuthedContext,
  { text, signature }: z.infer<typeof writtenLineSchema>,
): Promise<NextResponse> {
  if (!isSigned(text, ctx.user.id, signature)) throw new ApiError(403, "Unknown line");
  await requirePaid(ctx);
  try {
    // Made again on every call, so it counts.
    await takeAiUse(ctx.supabase);
  } catch (err) {
    throw new ApiError(429, err instanceof AIError ? err.message : "Try again later.");
  }
  return recording(text, false);
}
