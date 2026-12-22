import { formatExamDate } from "./format";

export type PlanPhase = "foundation" | "build" | "sharpen" | "final_week";

const PHASES: Record<PlanPhase, { label: string; hint: string }> = {
  foundation: { label: "Foundation", hint: "broad coverage of every client-need category." },
  build: { label: "Build", hint: "your weakest categories first, with regular review of the rest." },
  sharpen: { label: "Sharpen", hint: "exam-style mixed sets and timed simulations." },
  final_week: { label: "Final week", hint: "light review, confidence and rest." },
};

function headline(daysLeft: number | null): string {
  if (daysLeft === null) return "Your NCLEX-RN plan";
  if (daysLeft < 0) return "Your exam date has passed";
  if (daysLeft === 0) return "Your exam is today";
  return `${daysLeft} ${daysLeft === 1 ? "day" : "days"} until your exam`;
}

/** Page title of the exam home: the countdown, the date and the study phase. */
export function CountdownHeader({
  examDate,
  daysLeft,
  phase,
}: {
  examDate: string | null;
  daysLeft: number | null;
  phase: PlanPhase;
}) {
  const phaseInfo = PHASES[phase];
  const upcoming = examDate !== null && daysLeft !== null && daysLeft >= 0;

  return (
    <header>
      <h1 className="text-title-1 text-foreground">{headline(daysLeft)}</h1>
      <p className="mt-2 max-w-prose text-body text-muted">
        {upcoming ? (
          <>
            {formatExamDate(examDate)}. {phaseInfo.label} phase: {phaseInfo.hint}
          </>
        ) : (
          <>
            {daysLeft === null
              ? "Add your exam date and we'll pace the plan to it. "
              : "Set a new date to keep your plan on track. "}
            {/* Plain anchor: native fragment navigation, no route change. */}
            <a href="#examDate" className="text-brand-text underline-offset-4 hover:underline">
              Set exam date
            </a>
          </>
        )}
      </p>
    </header>
  );
}
