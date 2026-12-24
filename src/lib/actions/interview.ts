"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { trustedClient } from "@/lib/supabase/admin";
import { getPaidWindow } from "@/lib/billing/access";
import { officerReply, type OfficerReply } from "@/lib/ai/officer";
import { takeAiUse } from "@/lib/ai/limit";
import { getActiveTest } from "@/lib/exam/queries";
import { interviewScoresSchema, type InterviewScores } from "@/lib/interview/scores";
import { speakingQuestion } from "@/lib/interview/script";

const MAX_ANSWER = 500;

/**
 * The officer listens to one answer. Nothing said here is stored. `null` means the AI was not
 * available; the interview goes on and counts the answer as clear.
 */
export async function answerOfficer(questionId: string, answer: string): Promise<OfficerReply | null> {
  const question = typeof questionId === "string" ? speakingQuestion(questionId) : undefined;
  const said = typeof answer === "string" ? answer.trim().slice(0, MAX_ANSWER) : "";
  if (!question || !said) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  try {
    if (!(await getPaidWindow(supabase, user.id)).isPaid) return null;
    await takeAiUse(supabase);
    return await officerReply(question, said);
  } catch (err) {
    console.error("[interview] officer failed", err instanceof Error ? err.message : err);
    return null;
  }
}

const saveSchema = z.object({ id: z.uuid(), sessionId: z.uuid().nullable(), scores: interviewScoresSchema });

/** Saves the scores of a finished interview. The same id again replaces them. */
export async function saveInterview(input: {
  id: string;
  sessionId: string | null;
  scores: InterviewScores;
}): Promise<{ ok: boolean }> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { id, sessionId, scores } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };

  try {
    if (!(await getPaidWindow(supabase, user.id)).isPaid) return { ok: false };
    const [test, session, existing] = await Promise.all([
      getActiveTest(supabase, user.id),
      // Only the learner's own session may be linked.
      sessionId
        ? supabase.from("exam_sessions").select("id").eq("id", sessionId).eq("user_id", user.id).maybeSingle()
        : null,
      supabase.from("mock_interviews").select("id").eq("id", id).eq("user_id", user.id).maybeSingle(),
    ]);
    const trusted = trustedClient(supabase);
    const { error } = existing.data
      ? await trusted.from("mock_interviews").update({ scores }).eq("id", id).eq("user_id", user.id)
      : await trusted
          .from("mock_interviews")
          .insert({ id, user_id: user.id, exam_id: test.examId, session_id: session?.data?.id ?? null, scores });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("[interview] save failed", err instanceof Error ? err.message : err);
    return { ok: false };
  }
  revalidatePath("/interview");
  return { ok: true };
}
