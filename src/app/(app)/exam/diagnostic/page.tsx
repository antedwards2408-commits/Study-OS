import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/button";
import { SessionIntro } from "@/components/exam/session-intro";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { requireFullAccess } from "@/lib/billing/gate";
import { DIAGNOSTIC_LENGTH } from "@/lib/exam/constants";

export const metadata: Metadata = { title: "Diagnostic" };

const FACTS = [
  { term: "No time limit", detail: "Leave whenever you need to. Submitted answers are saved." },
  {
    term: "Results at the end",
    detail: "Answers are final, and you see what was correct once you finish.",
  },
];

export default async function DiagnosticIntroPage() {
  await requireFullAccess();

  return (
    <SessionIntro
      title="Diagnostic"
      lead="Find out where you stand against the passing standard, and which topics to work on first."
      facts={[
        { term: `${DIAGNOSTIC_LENGTH} questions`, detail: "Official questions from all over the list, one at a time." },
        ...FACTS,
      ]}
      actions={
        <>
          <StartSessionButton mode="diagnostic">Start diagnostic</StartSessionButton>
          <LinkButton href="/exam" variant="ghost">
            Not now
          </LinkButton>
        </>
      }
    />
  );
}
