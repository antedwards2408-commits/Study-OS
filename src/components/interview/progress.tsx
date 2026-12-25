import { ArrowRight, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { PART_NAMES, changes, goodNews, passedAll, passedParts, type InterviewScores, type PartChange } from "@/lib/interview/scores";
import { cn } from "@/lib/utils";

const TREND = {
  up: { icon: TrendingUp, word: "Better", tone: "text-success" },
  down: { icon: TrendingDown, word: "Lower", tone: "text-danger" },
  same: { icon: Minus, word: "Same", tone: "text-muted" },
} as const;

/** One row for each part: "Civics, 2 of 5 to 5 of 5, better". */
export function ChangeList({
  changes: list,
  history,
}: {
  changes: PartChange[];
  /** All interviews to show as dots, oldest first. */
  history?: InterviewScores[];
}) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {list.map(({ part, from, to, trend }) => {
        const { icon: Icon, word, tone } = TREND[trend];
        return (
          <li key={part} className="flex items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="text-body font-medium text-foreground">{PART_NAMES[part]}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-body tabular-nums text-muted">
                {from !== to && (
                  <>
                    {from}
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden />
                    <span className="sr-only">to</span>
                  </>
                )}
                <span className="text-foreground">{to}</span>
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className={cn("flex items-center gap-2 text-small font-medium", tone)}>
                <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                {word}
              </span>
              {history && <Dots passed={history.map((s) => passedParts(s)[part])} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** One dot for each interview: filled when the part was passed. */
function Dots({ passed }: { passed: boolean[] }) {
  return (
    <span className="flex gap-1.5">
      <span className="sr-only">
        Passed in {passed.filter(Boolean).length} of {passed.length} interviews
      </span>
      {passed.map((ok, i) => (
        <span
          key={i}
          aria-hidden
          className={cn("h-2.5 w-2.5 rounded-full border-[1.5px]", ok ? "border-success bg-success" : "border-border-control")}
        />
      ))}
    </span>
  );
}

/** From the first interview to the newest one. */
export function InterviewProgress({ history }: { /** Oldest first, at least two. */ history: InterviewScores[] }) {
  const newest = history[history.length - 1];
  const list = changes(history[0], newest);
  return (
    <>
      <p className="mb-4 max-w-prose text-body text-muted">
        {goodNews(list) ?? (passedAll(newest) ? "You passed every part again." : "No part has gone up yet.")} Each dot is one of your last {history.length} interviews, the
        newest on the right. A filled dot is a pass.
      </p>
      <ChangeList changes={list} history={history} />
    </>
  );
}
