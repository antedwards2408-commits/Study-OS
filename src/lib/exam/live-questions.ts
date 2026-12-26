import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAll } from "@/lib/supabase/fetch-all";
import type { Question } from "@/types/exam";
import { CIVICS_2008, CIVICS_2025, type CivicsTest } from "./civics";
import { safeParseQuestion } from "./schemas";

// The official questions are the same for everybody and rarely change, so they are read from the
// database once and kept, instead of on every page and every answer. A change in the database
// shows after a few minutes.
//
// They include the answers: keep them on the server until a learner may see them.

const KEEP_SECONDS = 300;

/** Shared between servers, so that a new one doesn't have to ask the database. */
const load = unstable_cache(
  async () => {
    const admin = createAdminClient();
    const rows = await fetchAll((from, to) =>
      admin
        .from("questions")
        .select("*")
        .in("exam_id", [CIVICS_2025.examId, CIVICS_2008.examId])
        .eq("status", "live")
        .order("id")
        .range(from, to),
    );
    // Thrown, so that an empty list is never kept.
    if (rows.length === 0) throw new Error("No live questions");
    return rows;
  },
  ["live-questions"],
  { revalidate: KEEP_SECONDS },
);

async function read(): Promise<ReadonlyMap<string, Question>> {
  const questions = new Map<string, Question>();
  for (const row of await load()) {
    const parsed = safeParseQuestion(row);
    if (parsed.ok) questions.set(row.id, parsed.question);
    else console.error(`[exam] skipping invalid question ${row.id}: ${parsed.error}`);
  }
  return questions;
}

let kept: { until: number; questions: Promise<ReadonlyMap<string, Question>> } | null = null;

/** Every live question of both tests by id, in the official order. Never change what it returns. */
export function liveQuestions(): Promise<ReadonlyMap<string, Question>> {
  if (kept && kept.until > Date.now()) return kept.questions;
  const entry = { until: Date.now() + KEEP_SECONDS * 1000, questions: read() };
  kept = entry;
  // A failed read is tried again by the next request.
  entry.questions.catch(() => {
    if (kept === entry) kept = null;
  });
  return entry.questions;
}

/** The live questions of one test, in the official order. */
export const questionsOf = async (test: CivicsTest): Promise<Question[]> =>
  [...(await liveQuestions()).values()].filter((q) => q.exam_id === test.examId);

/** The live ones among these ids. */
export async function questionsById(ids: readonly string[]): Promise<Map<string, Question>> {
  const all = await liveQuestions();
  return new Map(ids.flatMap((id) => (all.has(id) ? [[id, all.get(id)!] as const] : [])));
}
