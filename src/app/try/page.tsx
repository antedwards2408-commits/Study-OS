import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Teaser } from "@/components/teaser/teaser";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { safeParseQuestion, toDeliverable } from "@/lib/exam/schemas";
import { TEASER_IDS, type TeaserQuestion } from "@/lib/exam/teaser";

export const metadata: Metadata = {
  title: "Free diagnostic | StudyOS",
  description: "Answer five official questions from the US citizenship civics test and see your score. No account needed.",
};

/** The five questions with their answers: they are only a taste, so they may go to the browser. */
async function loadTeaser(): Promise<TeaserQuestion[]> {
  if (!isAdminConfigured()) return [];
  const { data, error } = await createAdminClient().from("questions").select("*").eq("status", "live").in("id", TEASER_IDS);
  if (error) {
    console.error(`[try] ${error.message}`);
    return [];
  }
  return TEASER_IDS.flatMap((id) => {
    const row = data.find((r) => r.id === id);
    const parsed = row ? safeParseQuestion(row) : null;
    if (!parsed?.ok || parsed.question.type !== "short_answer") return [];
    const { accepted, note } = parsed.question.answer;
    const question = toDeliverable(parsed.question);
    if (question.type !== "short_answer") return [];
    return [{ id, question, accepted, note, explanation: parsed.question.rationale }];
  });
}

export default async function TryPage() {
  await connection();
  const questions = await loadTeaser();
  // Without the questions there is nothing to show here; an account still works.
  if (questions.length < TEASER_IDS.length) redirect("/sign-up");
  return <Teaser questions={questions} />;
}
