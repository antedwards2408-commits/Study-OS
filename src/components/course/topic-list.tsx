import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { RowList } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn, masteryLevel } from "@/lib/utils";

const TEXT_TONE = { danger: "text-danger", warning: "text-warning", success: "text-success" };

export interface MasteryRow {
  id: string;
  href: string;
  name: string;
  meta?: string;
  /** 0-100, or null when there are no answers yet. */
  mastery: number | null;
}

/** "6 answers": how much a mastery score rests on. */
export function answersLabel(count: number): string {
  return `${count} ${count === 1 ? "answer" : "answers"}`;
}

/** Status word, percentage and bar for a 0-100 mastery score. */
export function MasteryMeter({ value, name }: { value: number | null; name: string }) {
  if (value === null) return <span className="text-caption text-muted">Not started</span>;
  const score = Math.round(value);
  const level = masteryLevel(score);
  return (
    <span className="block">
      <span className="mb-2 flex items-baseline justify-between gap-2">
        <span className={cn("text-caption", TEXT_TONE[level.color])}>{level.label}</span>
        <span className="font-mono text-small tabular-nums text-foreground">{score}%</span>
      </span>
      <ProgressBar value={score} tone={level.color} label={`${name} mastery`} />
    </span>
  );
}

/** Topics (or courses) with how well each is known; every row opens its page. */
export function MasteryList({ rows }: { rows: MasteryRow[] }) {
  return (
    <RowList>
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={row.href}
            className="press group grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_auto] md:gap-x-6"
          >
            <span className="min-w-0">
              <span className="line-clamp-2 text-body font-medium wrap-anywhere text-foreground group-hover:text-brand-text">
                {row.name}
              </span>
              {row.meta && <span className="mt-1 line-clamp-2 text-small text-muted">{row.meta}</span>}
            </span>
            <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
              <MasteryMeter value={row.mastery} name={row.name} />
            </span>
            <ChevronRight className="h-5 w-5 text-muted" strokeWidth={1.5} aria-hidden />
          </Link>
        </li>
      ))}
    </RowList>
  );
}
