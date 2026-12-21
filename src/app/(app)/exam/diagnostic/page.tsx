import type { Metadata } from "next";
import { Activity, Clock, PauseCircle, Target } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { NCLEX_RN_CATEGORIES } from "@/lib/exam/constants";

export const metadata: Metadata = { title: "Diagnostic test" };

const POINTS = [
  {
    icon: Target,
    title: "Adaptive",
    body: "Each question is chosen based on how you answered the last one, so we find your level quickly.",
  },
  {
    icon: Clock,
    title: "Short",
    body: "Most learners finish in well under an hour. There is no time limit.",
  },
  {
    icon: PauseCircle,
    title: "Pause anytime",
    body: "Progress is saved after every answer. Leave and pick up where you stopped.",
  },
  {
    icon: Activity,
    title: "No feedback until the end",
    body: "Answers and rationales are hidden while you test so they don't influence later items.",
  },
];

export default function DiagnosticIntroPage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <p className="text-sm font-medium text-brand">NCLEX-RN</p>
        <h1 className="mt-1 text-2xl font-semibold text-foreground">Diagnostic test</h1>
        <p className="mt-2 text-sm text-muted">
          A baseline across every NCLEX-RN client-need category. Your results estimate your current
          ability, your chance of passing, and where to focus your study plan.
        </p>
      </div>

      <Card>
        <CardHeader title="What to expect" />
        <ul className="grid gap-4 sm:grid-cols-2">
          {POINTS.map(({ icon: Icon, title, body }) => (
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
        <CardHeader
          title="Categories covered"
          description="Questions include standard and Next Generation (NGN) item types."
        />
        <ul className="flex flex-wrap gap-2">
          {NCLEX_RN_CATEGORIES.map((c) => (
            <li
              key={c.id}
              className="rounded-full border border-border px-3 py-1 text-xs text-foreground"
            >
              {c.name}
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex flex-wrap items-start gap-3">
        <StartSessionButton mode="diagnostic" size="lg">
          Start diagnostic
        </StartSessionButton>
        <LinkButton href="/exam" variant="ghost" size="lg">
          Not now
        </LinkButton>
      </div>
    </div>
  );
}
