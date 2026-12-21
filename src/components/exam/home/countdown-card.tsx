import { CalendarDays } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatExamDate } from "./format";

export type PlanPhase = "foundation" | "build" | "sharpen" | "final_week";

const PHASES: Record<PlanPhase, { label: string; hint: string }> = {
  foundation: { label: "Foundation", hint: "Broad coverage of every client-need category." },
  build: { label: "Build", hint: "Targeting your weakest categories while keeping the rest warm." },
  sharpen: { label: "Sharpen", hint: "Exam-style mixed sets and timed simulations." },
  final_week: { label: "Final week", hint: "Light review, confidence and rest. No cramming." },
};

export function CountdownCard({
  examDate,
  daysLeft,
  phase,
  minutesPerDay,
}: {
  examDate: string | null;
  daysLeft: number | null;
  phase: PlanPhase;
  minutesPerDay: number;
}) {
  const phaseInfo = PHASES[phase];
  const past = daysLeft !== null && daysLeft < 0;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-muted">
        <CalendarDays className="h-4 w-4" />
        <span className="text-sm font-medium">Exam countdown</span>
      </div>

      {examDate && daysLeft !== null && !past ? (
        <div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold text-foreground tabular-nums">{daysLeft}</span>
            <span className="text-sm text-muted">
              {daysLeft === 1 ? "day to go" : daysLeft === 0 ? "days — it's exam day!" : "days to go"}
            </span>
          </div>
          <p className="text-sm text-muted mt-1">{formatExamDate(examDate)}</p>
        </div>
      ) : (
        <div>
          <p className="text-sm font-medium text-foreground">
            {past ? "Your exam date has passed" : "No exam date set"}
          </p>
          <p className="text-sm text-muted mt-1">
            {past
              ? "Update your exam date below to keep your plan on track."
              : "Add your date below and we'll pace your plan to it."}
          </p>
        </div>
      )}

      <div className="rounded-xl bg-brand-soft px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted">Study phase</span>
          <Badge tone="brand">{phaseInfo.label}</Badge>
        </div>
        <p className="text-xs text-muted mt-1.5">{phaseInfo.hint}</p>
      </div>

      <p className="text-xs text-muted">Daily goal: {minutesPerDay} minutes</p>
    </Card>
  );
}
