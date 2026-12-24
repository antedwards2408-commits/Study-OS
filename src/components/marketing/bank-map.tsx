import type { ReactNode } from "react";
import type { CivicsTest } from "@/lib/exam/civics";
import { cn } from "@/lib/utils";

/**
 * The whole official list as one square per question, by section. Questions the visitor has
 * tried are filled in at their place, which shows how much of the list is left.
 */
export function BankMap({
  test,
  results = {},
  children,
}: {
  test: CivicsTest;
  /** Right or wrong, by official question number. */
  results?: Record<number, boolean>;
  /** Shown under the last section. */
  children?: ReactNode;
}) {
  // The official list numbers its questions topic by topic.
  const topics = test.topics.map((t, i) => {
    const first = 1 + test.topics.slice(0, i).reduce((sum, before) => sum + before.size, 0);
    return { ...t, numbers: Array.from({ length: t.size }, (_, n) => first + n) };
  });
  const sections = [...new Set(topics.map((t) => t.domain))].map((name) => {
    const own = topics.filter((t) => t.domain === name);
    const numbers = own.flatMap((t) => t.numbers);
    const tried = numbers.filter((n) => n in results);
    return { name, topics: own, numbers, tried: tried.length, correct: tried.filter((n) => results[n]).length };
  });

  return (
    <div>
      {sections.map((s) => (
        <section key={s.name} aria-label={s.name} className="border-t border-border py-6">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-title-3 text-foreground">{s.name}</h3>
            <p className="shrink-0 text-small text-muted">
              <span className="font-mono tabular-nums">{s.numbers.length}</span> questions
            </p>
          </div>
          {s.tried > 0 && (
            <p className="mt-1 text-small text-muted">
              You got{" "}
              <span className="font-mono tabular-nums">
                {s.correct} of {s.tried}
              </span>{" "}
              here
            </p>
          )}
          <div
            role="img"
            aria-label={`${s.tried > 0 ? `${s.tried} tried, ` : ""}${s.numbers.length - s.tried} questions to go`}
            className="mt-3 flex flex-wrap gap-1"
          >
            {s.numbers.map((n) => (
              <span
                key={n}
                className={cn(
                  "h-3 w-3 rounded-[2px]",
                  results[n] === undefined ? "bg-fill-strong" : results[n] ? "bg-success" : "bg-danger",
                )}
              />
            ))}
          </div>
          <p className="mt-3 text-small text-muted">{s.topics.map((t) => t.name).join(", ")}</p>
        </section>
      ))}
      {children}
    </div>
  );
}
