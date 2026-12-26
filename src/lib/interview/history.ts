import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { interviewScoresSchema, type InterviewScores } from "./scores";

export type PastInterview = { id: string; at: string; scores: InterviewScores };

/** The learner's latest interviews, newest first. */
export async function pastInterviews(
  supabase: SupabaseClient<Database>,
  userId: string,
  limit: number,
): Promise<PastInterview[]> {
  const { data, error } = await supabase
    .from("mock_interviews")
    .select("id, scores, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  // The table arrives with migration 0010; the interview itself works without it.
  if (error) console.error("[interview] history failed", error.message);
  return (data ?? []).flatMap((row) => {
    const scores = interviewScoresSchema.safeParse(row.scores);
    return scores.success ? [{ id: row.id, at: row.created_at, scores: scores.data }] : [];
  });
}

/** Without full access there is one interview, and this account has had it. */
export const usedFreeInterview = async (supabase: SupabaseClient<Database>, userId: string): Promise<boolean> =>
  (await pastInterviews(supabase, userId, 1)).length > 0;
