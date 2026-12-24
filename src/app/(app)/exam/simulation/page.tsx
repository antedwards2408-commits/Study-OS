import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { SessionIntro } from "@/components/exam/session-intro";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { getAccess } from "@/lib/billing/access";
import { CAREQA_FIRST, CAREQA_LAST } from "@/lib/exam/constants";
import { getExamBySlug } from "@/lib/exam/queries";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const metadata: Metadata = { title: "Exam simulation" };

export default async function SimulationIntroPage() {
  const supabase = await createClient();
  const user = await getSessionUser();
  const [access, exam] = await Promise.all([
    user ? getAccess(supabase, user.id) : null,
    getExamBySlug(supabase),
  ]);
  const minItems = exam?.min_items ?? 85;
  const maxItems = exam?.max_items ?? 150;

  const { count: bankSize } = exam
    ? await supabase
        .from("questions")
        .select("id", { count: "exact", head: true })
        .eq("exam_id", exam.id)
        .eq("status", "live")
        // CareQA questions (see isCareQaQuestion) are never used in a simulation.
        .or(`id.lt.${CAREQA_FIRST},id.gt.${CAREQA_LAST}`)
    : { count: null };

  const left =
    access && !access.isPaid ? Math.max(0, access.freeLimit - access.questionsUsedThisMonth) : null;
  const bankTooSmall = bankSize !== null && bankSize < minItems;
  // Don't sell a pass for a simulation the question bank can't complete yet.
  const needsPass = left !== null && left < minItems && !bankTooSmall;
  const outOfQuestions = left === 0;

  const facts = [
    {
      term: `${minItems} to ${maxItems} questions`,
      detail:
        "Each question depends on how you answered the ones before. The exam stops once it is clear whether you are above or below the passing standard.",
    },
    {
      term: "Up to 5 hours",
      detail: "The clock keeps running if you leave. If it runs out before the result is clear, there is no pass or fail.",
    },
    { term: "No going back", detail: "Answers are final, as on exam day. You can flag questions to review later." },
    {
      term: "Results at the end",
      detail: "Pass or fail for this simulation, a breakdown by category, and every missed question explained.",
    },
  ];

  return (
    <SessionIntro
      title="Exam simulation"
      lead="A rehearsal with the length, time limit and question types of the NCLEX-RN. Use a laptop if you can: case studies are easier to read side by side."
      facts={facts}
      notice={
        needsPass || bankTooSmall || outOfQuestions ? (
          <>
            {outOfQuestions && <p>You&apos;ve used your free questions for this month.</p>}
            {needsPass && !outOfQuestions && (
              <p>
                You have {left} free {left === 1 ? "question" : "questions"} left this month. A
                simulation needs at least {minItems}, so you need a pass to finish it.
              </p>
            )}
            {bankTooSmall && (
              <p>
                The question bank has {bankSize} questions right now. A simulation will end early,
                without a pass or fail result.
              </p>
            )}
          </>
        ) : undefined
      }
      actions={
        <>
          {(needsPass || outOfQuestions) && <LinkButton href="/pricing">See passes</LinkButton>}
          {!outOfQuestions && (
            <StartSessionButton mode="simulation" variant={needsPass ? "secondary" : "primary"}>
              {needsPass ? "Start anyway" : "Start simulation"}
            </StartSessionButton>
          )}
          <LinkButton href="/exam" variant="ghost">
            Not now
          </LinkButton>
        </>
      }
    />
  );
}
