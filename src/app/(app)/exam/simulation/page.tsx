import type { Metadata } from "next";
import { Ban, Clock, ListOrdered, Lock } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StartSessionButton } from "@/components/exam/start-session-button";

export const metadata: Metadata = { title: "NCLEX simulation" };

const RULES = [
  {
    icon: ListOrdered,
    title: "85 to 150 questions",
    body: "Computerized adaptive testing: the exam ends as soon as we are confident you are above or below the passing standard.",
  },
  {
    icon: Clock,
    title: "Up to 5 hours",
    body: "A countdown is shown at the top. When time runs out, the exam is scored with the answers you gave.",
  },
  {
    icon: Lock,
    title: "No going back",
    body: "Each answer is final once submitted, just like test day.",
  },
  {
    icon: Ban,
    title: "No feedback until the end",
    body: "Correct answers and rationales are available in review after you finish.",
  },
];

export default function SimulationIntroPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-brand">NCLEX-RN</p>
        <h1 className="mt-1 text-2xl font-semibold text-foreground">Full NCLEX simulation</h1>
        <p className="mt-2 text-sm text-muted">
          A test-day rehearsal with the same length rules, time limit and question types as the
          NCLEX-RN, including Next Generation case studies. At the end you get a pass/fail call
          and a breakdown by client-need category.
        </p>
      </div>

      <Card>
        <CardHeader title="Exam rules" />
        <ul className="grid gap-4 sm:grid-cols-2">
          {RULES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">{title}</p>
                <p className="mt-0.5 text-sm text-muted">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHeader title="Before you start" />
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>Find a quiet place and set aside enough uninterrupted time.</li>
          <li>Use a laptop or desktop if you can; case studies are easier to read side by side.</li>
          <li>
            Keyboard: <kbd className="rounded border border-border px-1">Enter</kbd> submits,{" "}
            <kbd className="rounded border border-border px-1">F</kbd> flags a question to study later.
          </li>
          <li>If you have to leave, the clock keeps running and you can resume from the exam page.</li>
        </ul>
      </Card>

      <div className="flex flex-wrap items-start gap-3">
        <StartSessionButton mode="simulation" size="lg">
          Start simulation
        </StartSessionButton>
        <LinkButton href="/exam" variant="ghost" size="lg">
          Not now
        </LinkButton>
      </div>
    </div>
  );
}
