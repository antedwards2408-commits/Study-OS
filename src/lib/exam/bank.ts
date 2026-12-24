import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "@/lib/supabase/fetch-all";
import type { Database } from "@/types/database";
import type { QuestionType } from "@/types/exam";
import { getWithheldQuestionIds } from "./queries";

type Client = SupabaseClient<Database>;

/** Where a learner stands with one question, from their latest answer to it. */
export type QuestionProgress = "new" | "missed" | "answered";

/** How many questions share a category, type and progress. */
export interface BankCount {
  categoryId: string;
  type: QuestionType;
  progress: QuestionProgress;
  count: number;
}

/** Ids in supabase/seed/careqa start with this. Their licence requires a visible credit. */
const CAREQA_ID_PREFIX = "d1000000-";

/** Answers looked at, newest first. */
const ATTEMPTS_READ = 10_000;

/**
 * Latest result per question the learner has answered. Questions from an unfinished diagnostic or
 * simulation have the result `null`: they count as answered, but whether they were right stays hidden.
 */
export async function loadLatestResults(
  supabase: Client,
  userId: string,
): Promise<Map<string, boolean | null>> {
  const [attempts, withheld] = await Promise.all([
    fetchAll(
      (from, to) =>
        supabase
          .from("attempts")
          .select("question_id, correct")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      ATTEMPTS_READ,
    ),
    getWithheldQuestionIds(supabase, userId),
  ]);
  const latest = new Map<string, boolean | null>();
  for (const a of attempts) if (!latest.has(a.question_id)) latest.set(a.question_id, a.correct);
  for (const id of withheld) latest.set(id, null);
  return latest;
}

/** The live question bank as counts. No stems or answers leave the server. */
export async function getBankCounts(
  supabase: Client,
  examId: string,
  userId: string,
): Promise<{ counts: BankCount[]; hasCareQa: boolean }> {
  const [questions, results] = await Promise.all([
    fetchAll((from, to) =>
      supabase
        .from("questions")
        .select("id, category_id, type")
        .eq("exam_id", examId)
        .eq("status", "live")
        .order("id")
        .range(from, to),
    ),
    loadLatestResults(supabase, userId),
  ]);
  const counts = new Map<string, BankCount>();
  for (const q of questions) {
    // A hidden result shows as answered, never as missed.
    const progress = !results.has(q.id) ? "new" : results.get(q.id) === false ? "missed" : "answered";
    const key = `${q.category_id}|${q.type}|${progress}`;
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { categoryId: q.category_id, type: q.type, progress, count: 1 });
  }
  return {
    counts: [...counts.values()],
    hasCareQa: questions.some((q) => q.id.startsWith(CAREQA_ID_PREFIX)),
  };
}
