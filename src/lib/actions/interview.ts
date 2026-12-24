"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { trustedClient } from "@/lib/supabase/admin";
import { getPaidWindow } from "@/lib/billing/access";
import { officerReply, type OfficerReply } from "@/lib/ai/officer";
import { takeAiUse } from "@/lib/ai/limit";
import { loadQuestions } from "@/lib/exam/practice-exams";
import { getActiveTest } from "@/lib/exam/queries";
import { interviewScoresSchema, type InterviewScores } from "@/lib/interview/scores";
import type { MissedAnswer } from "@/lib/interview/state";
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

/** Civics answers of an interview that the server has, for when a reply got lost on the way. */
export async function civicsSoFar(
  sessionId: string,
): Promise<{ correct: number; wrong: number; missed: MissedAnswer[] } | null> {
  if (!z.guid().safeParse(sessionId).success) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  // Only practice shows official answers before the session is finished.
  const { data: session } = await supabase
    .from("exam_sessions")
    .select("id")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .eq("mode", "practice")
    .maybeSingle();
  if (!session) return null;
  const { data: attempts } = await supabase
    .from("attempts")
    .select("question_id, correct, response")
    .eq("session_id", session.id)
    .eq("user_id", user.id)
    .order("created_at");
  if (!attempts) return null;
  const wrong = attempts.filter((a) => !a.correct);
  const questions = await loadQuestions(
    { supabase, trusted: trustedClient(supabase), user },
    wrong.map((a) => a.question_id),
  );
  return {
    correct: attempts.length - wrong.length,
    wrong: wrong.length,
    missed: wrong.flatMap((a) => {
      const q = questions.get(a.question_id);
      if (q?.type !== "short_answer") return [];
      const answers = a.response.type === "short_answer" ? a.response.answers : [];
      return [{ questionId: q.id, stem: q.stem, answers, ...q.answer, need: q.options.need }];
    }),
  };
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
