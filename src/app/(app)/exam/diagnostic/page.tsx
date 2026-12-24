import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { SessionIntro } from "@/components/exam/session-intro";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { getAccess } from "@/lib/billing/access";
import { diagnosticLength } from "@/lib/billing/pricing";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const metadata: Metadata = { title: "Diagnostic" };

const FACTS = [
  { term: "No time limit", detail: "Leave whenever you need to. Submitted answers are saved." },
  {
    term: "Results at the end",
    detail: "Answers are final, and you see what was correct once you finish.",
  },
];

export default async function DiagnosticIntroPage() {
  const supabase = await createClient();
  const user = await getSessionUser();
  const access = user ? await getAccess(supabase, user.id) : null;
  const left =
    access && !access.isPaid ? Math.max(0, access.freeLimit - access.questionsUsedThisMonth) : null;
  const questions = diagnosticLength(access?.isPaid ?? false);
  const short = left !== null && left < questions;

  return (
    <SessionIntro
      title="Diagnostic"
      lead="Find out where you stand against the passing standard, and which topics to work on first."
      facts={[
        { term: `${questions} questions`, detail: "Official questions from all over the list, one at a time." },
        ...FACTS,
      ]}
      notice={
        short ? (
          <p>
            {left === 0
              ? "You've used your free questions for this month."
              : `You have ${left} free ${left === 1 ? "question" : "questions"} left this month, so you won't be able to finish on the free plan.`}{" "}
            You can continue with full access, or when your free questions reset next month.
          </p>
        ) : undefined
      }
      actions={
        <>
          {left === 0 ? (
            <LinkButton href="/pricing">Get full access</LinkButton>
          ) : (
            <StartSessionButton mode="diagnostic">Start diagnostic</StartSessionButton>
          )}
          <LinkButton href="/exam" variant="ghost">
            Not now
          </LinkButton>
        </>
      }
    />
  );
}
