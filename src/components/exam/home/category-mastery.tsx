import { cn } from "@/lib/utils";
import { abilityToPercent } from "./format";
import { StartSessionButton } from "@/components/exam/start-session-button";

export interface CategoryMasteryView {
  categoryId: string;
  name: string;
  /** Official section the topic belongs to. */
  domain: string;
  weight: number;
  ability: number;
  uncertainty: number;
  attemptsCount: number;
}

export function categoryStatus(percent: number, attempts: number) {
  if (attempts === 0) return { label: "Not started", text: "text-muted", fill: "bg-transparent" };
  if (percent < 45) return { label: "Below standard", text: "text-danger", fill: "bg-danger" };
  if (percent < 60) return { label: "Near standard", text: "text-warning", fill: "bg-warning" };
  return { label: "Above standard", text: "text-success", fill: "bg-success" };
}

/** Attempted topics from weakest to strongest, then the rest by share of the official list. */
export function weakestFirst(rows: CategoryMasteryView[]): CategoryMasteryView[] {
  return [...rows].sort((a, b) => {
    if (a.attemptsCount > 0 && b.attemptsCount > 0) return a.ability - b.ability;
    if (a.attemptsCount > 0) return -1;
    if (b.attemptsCount > 0) return 1;
    return b.weight - a.weight;
  });
}

/**
 * Per-topic ability as a divided list, by share of the official list or weakest first. The mark
 * at 50% is the passing standard; bars are a logistic view of ability.
 */
export function CategoryMastery({
  rows,
  passingAbility,
  order = "weight",
}: {
  rows: CategoryMasteryView[];
  passingAbility: number;
  order?: "weight" | "weakest";
}) {
  const ordered = order === "weakest" ? weakestFirst(rows) : [...rows].sort((a, b) => b.weight - a.weight);

  return (
    <section aria-labelledby="categories-title">
      <h2 id="categories-title" className="text-title-2 text-foreground">
        Topics
      </h2>
      <p className="mt-1 text-body text-muted">
        {order === "weakest" ? "Weakest first." : "Largest share of the official list first."} The mark on each bar is the passing standard.
      </p>
      <ul className="mt-4 border-b border-border">
        {ordered.map((row) => {
          const percent = row.attemptsCount > 0 ? abilityToPercent(row.ability, passingAbility) : 0;
          const s = categoryStatus(percent, row.attemptsCount);
          return (
            <li
              key={row.categoryId}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-t border-border py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_auto] md:gap-x-6"
            >
              <div className="min-w-0">
                <p className="text-body font-medium text-foreground">{row.name}</p>
                <p className="mt-1 text-small text-muted">
                  {row.domain},{" "}
                  <span className="font-mono tabular-nums">{Math.round(row.weight * 100)}%</span> of the list,{" "}
                  <span className="font-mono tabular-nums">{row.attemptsCount}</span> answered
                </p>
              </div>
              <div className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
                <p className={cn("mb-2 text-caption", s.text)}>{s.label}</p>
                <div
                  className="relative h-1 rounded-full bg-fill-strong"
                  role="progressbar"
                  aria-label={`${row.name} mastery`}
                  aria-valuenow={Math.round(percent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={s.label}
                >
                  <div
                    className={cn("h-full rounded-full", s.fill)}
                    style={{ width: `${percent}%` }}
                  />
                  <span
                    aria-hidden
                    className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-foreground"
                  />
                </div>
              </div>
              <StartSessionButton mode="practice" categoryId={row.categoryId} variant="secondary" size="sm">
                Practice<span className="sr-only"> {row.name}</span>
              </StartSessionButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
