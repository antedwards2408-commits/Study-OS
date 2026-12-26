import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";
import { AIError } from "@/lib/ai/groq";
import { takeAiUse } from "@/lib/ai/limit";
import { isSigned, officerVoice } from "@/lib/ai/voice";
import { getPaidWindow } from "@/lib/billing/access";
import { withLocalAnswer } from "@/lib/exam/local-answers";
import { getLiveQuestion } from "@/lib/exam/queries";
import { ApiError, type AuthedContext } from "@/lib/exam/session-service";
import { answerLine, isFreeLine, questionOfAnswer, questionOfLine, spokenAnswer, textOfLine } from "./lines";

async function recording(text: string, options: Parameters<typeof officerVoice>[1]): Promise<NextResponse> {
  try {
    const audio = await officerVoice(text, options);
    return new NextResponse(new Uint8Array(audio), { headers: { "Content-Type": "audio/wav" } });
  } catch (err) {
    if (!(err instanceof AIError)) console.error("[interview] voice failed", err instanceof Error ? err.name : "");
    throw new ApiError(503, "The officer's voice is not available right now.");
  }
}

const isPaid = async (ctx: AuthedContext) => (await getPaidWindow(ctx.supabase, ctx.user.id)).isPaid;

async function requirePaid(ctx: AuthedContext) {
  if (!(await isPaid(ctx))) {
    throw new ApiError(402, "The mock interview comes with full access.");
  }
}

async function questionText(ctx: AuthedContext, id: string): Promise<string | undefined> {
  const questionId = z.guid().safeParse(questionOfLine(id));
  return questionId.success ? (await getLiveQuestion(ctx.trusted, questionId.data))?.stem : undefined;
}

/** Only today's official answer for this learner: any other address isn't recorded. */
async function answerText(ctx: AuthedContext, id: string): Promise<string | undefined> {
  const questionId = z.guid().safeParse(questionOfAnswer(id));
  const found = questionId.success ? await getLiveQuestion(ctx.trusted, questionId.data) : null;
  const question = found && (await withLocalAnswer(found));
  if (question?.type !== "short_answer" || question.answer.accepted.length === 0) return undefined;
  const text = spokenAnswer({ accepted: question.answer.accepted, need: question.options.need });
  return answerLine(question.id, text).id === id ? text : undefined;
}

/** A line of the script, an official civics question or its answer. */
export async function knownLine(ctx: AuthedContext, id: string): Promise<NextResponse> {
  if (!isFreeLine(id)) await requirePaid(ctx);
  const text = textOfLine(id) ?? (await questionText(ctx, id)) ?? (await answerText(ctx, id));
  if (!text) throw new ApiError(404, "Unknown line");
  return recording(text, { keep: true, mayPay: () => isPaid(ctx) });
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
  return recording(text, { keep: false, mayPay: async () => true });
}
