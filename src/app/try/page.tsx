import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Teaser } from "@/components/teaser/teaser";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { liveQuestions } from "@/lib/exam/live-questions";
import { toDeliverable } from "@/lib/exam/schemas";
import { TEASER_IDS, type TeaserQuestion } from "@/lib/exam/teaser";
import { pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta(
  "Free diagnostic",
  "Answer five official questions from the US citizenship civics test and see your score. No account needed.",
);

/** The five questions with their answers: they are only a taste, so they may go to the browser. */
async function loadTeaser(): Promise<TeaserQuestion[]> {
  if (!isAdminConfigured()) return [];
  const questions = await liveQuestions().catch((err) => {
    console.error("[try]", err instanceof Error ? err.message : err);
    return null;
  });
  return TEASER_IDS.flatMap((id) => {
    const found = questions?.get(id);
    if (found?.type !== "short_answer") return [];
    const { accepted, note } = found.answer;
    const question = toDeliverable(found);
    if (question.type !== "short_answer") return [];
    return [{ id, question, accepted, note, explanation: found.rationale }];
  });
}

export default async function TryPage() {
  await connection();
  const questions = await loadTeaser();
  // Without the questions there is nothing to show here; an account still works.
  if (questions.length < TEASER_IDS.length) redirect("/sign-up");
  return <Teaser questions={questions} />;
}
