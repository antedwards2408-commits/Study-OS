import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { abilityToPercent } from "./format";
import { StartSessionButton } from "./start-session-button";

export interface CategoryMasteryView {
  categoryId: string;
  name: string;
  weight: number;
  ability: number;
  uncertainty: number;
  attemptsCount: number;
}

function status(percent: number, attempts: number) {
  if (attempts === 0) return { label: "Not started", tone: "neutral" as const, fill: "bg-slate-300" };
  if (percent < 45) return { label: "Below standard", tone: "danger" as const, fill: "bg-danger" };
  if (percent < 60) return { label: "Near standard", tone: "warning" as const, fill: "bg-warning" };
  return { label: "Above standard", tone: "success" as const, fill: "bg-success" };
}

/**
 * Per-category ability bars, ordered by test-plan weight. The dashed marker at
 * 50% is the NCLEX passing standard; bars are a logistic view of ability.
 */
export function CategoryMastery({
  rows,
  passingAbility,
}: {
  rows: CategoryMasteryView[];
  passingAbility: number;
}) {
  const ordered = [...rows].sort((a, b) => b.weight - a.weight);

  return (
    <Card>
      <CardHeader
        title="Category mastery"
        description="Client-need categories, largest share of the exam first. Dashed line = passing standard."
      />
      <ul className="flex flex-col gap-4">
        {ordered.map((row, i) => {
          const percent = row.attemptsCount > 0 ? abilityToPercent(row.ability, passingAbility) : 0;
          const s = status(percent, row.attemptsCount);
          return (
            <li key={row.categoryId} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{row.name}</p>
                  <p className="text-xs text-muted">
                    {Math.round(row.weight * 100)}% of exam · {row.attemptsCount} answered
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge tone={s.tone}>{s.label}</Badge>
                  <StartSessionButton
                    mode="practice"
                    categoryId={row.categoryId}
                    variant="ghost"
                    className="hidden sm:flex"
                  >
                    Practice
                  </StartSessionButton>
                </div>
              </div>
              <div
                className="relative h-2 w-full rounded-full bg-slate-100 overflow-hidden"
                role="progressbar"
                aria-label={`${row.name} mastery`}
                aria-valuenow={Math.round(percent)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={cn(
                    "h-full w-full origin-left rounded-full transition-transform duration-700 ease-out starting:scale-x-0 motion-reduce:transition-none",
                    s.fill,
                  )}
                  style={{ transform: `scaleX(${percent / 100})`, transitionDelay: `${i * 40}ms` }}
                />
                <span aria-hidden className="absolute inset-y-0 left-1/2 border-l border-dashed border-slate-400" />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
