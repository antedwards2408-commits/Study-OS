"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { trustedClient } from "@/lib/supabase/admin";
import { getPaidWindow } from "@/lib/billing/access";
import { loadQuestions } from "@/lib/exam/practice-exams";
import { testByVersion, type CivicsVersion } from "@/lib/exam/civics";
import { finishSession, reopenPractice } from "@/lib/exam/session-service";
import { interviewScoresSchema, type InterviewScores } from "@/lib/interview/scores";
import type { TurnResult } from "@/lib/interview/state";

/** Civics answers of an interview that the server has, for when a reply got lost on the way. */
export async function civicsSoFar(sessionId: string): Promise<TurnResult[] | null> {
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
  const questions = await loadQuestions(
    { supabase, trusted: trustedClient(supabase), user },
    attempts.map((a) => a.question_id),
  );
  return attempts.flatMap((a) => {
    const q = questions.get(a.question_id);
    if (q?.type !== "short_answer") return [];
    return [
      {
        part: "civics" as const,
        question: q.stem,
        passed: a.correct,
        heard: a.response.type === "short_answer" ? a.response.answers.join(", ") : "",
        official: { ...q.answer, need: q.options.need },
        questionId: q.id,
      },
    ];
  });
}

const saveSchema = z.object({
  id: z.uuid(),
  sessionId: z.uuid().nullable(),
  test: z.enum(["2025", "2008"]),
  scores: interviewScoresSchema,
});

/** Goes on with the civics questions of an interview that has ended. */
export async function reopenCivics(sessionId: string): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  try {
    if (!(await getPaidWindow(supabase, user.id)).isPaid) return { ok: false };
    await reopenPractice({ supabase, trusted: trustedClient(supabase), user }, sessionId);
    return { ok: true };
  } catch (err) {
    console.error("[interview] reopening failed", err instanceof Error ? err.message : err);
    return { ok: false };
  }
}

/**
 * Finishes the civics questions, which are a normal practice session, and saves the scores. The same
 * id again replaces them. `finished` is true when the results by topic can be opened.
 */
export async function saveInterview(input: {
  id: string;
  sessionId: string | null;
  test: CivicsVersion;
  scores: InterviewScores;
}): Promise<{ ok: boolean; finished: boolean; used?: boolean }> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, finished: false };
  const { id, sessionId, test, scores } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, finished: false };

  const trusted = trustedClient(supabase);
  let finished = false;
  try {
    // First, so that it never stays open with questions nobody will ask, whatever happens below.
    if (sessionId) await finishSession({ supabase, trusted, user }, sessionId);
    finished = sessionId !== null;
    if (!(await getPaidWindow(supabase, user.id)).isPaid) {
      // One free interview for each account.
      if (!scores.free || scores.full) return { ok: false, finished };
      const { data: others, error } = await trusted
        .from("mock_interviews")
        .select("id")
        .eq("user_id", user.id)
        .neq("id", id)
        .limit(1);
      if (error) return { ok: false, finished };
      if (others.length > 0) return { ok: false, finished, used: true };
    }
    const [session, existing] = await Promise.all([
      // Only the learner's own session may be linked.
      sessionId
        ? supabase.from("exam_sessions").select("id").eq("id", sessionId).eq("user_id", user.id).maybeSingle()
        : null,
      supabase.from("mock_interviews").select("id").eq("id", id).eq("user_id", user.id).maybeSingle(),
    ]);
    const { error } = existing.data
      ? await trusted.from("mock_interviews").update({ scores }).eq("id", id).eq("user_id", user.id)
      : await trusted
          .from("mock_interviews")
          .insert({
            id,
            user_id: user.id,
            exam_id: testByVersion(test).examId,
            session_id: session?.data?.id ?? null,
            scores,
          });
    if (error) throw new Error(error.message);
  } catch (err) {
    console.error("[interview] save failed", err instanceof Error ? err.message : err);
    return { ok: false, finished };
  }
  revalidatePath("/interview");
  return { ok: true, finished };
}
