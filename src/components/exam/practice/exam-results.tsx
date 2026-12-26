"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { AcceptAnswer, postAccept } from "@/components/exam/accept-answer";
import { Explanation, Meaning } from "@/components/exam/help-language";
import { OfficialAnswers } from "@/components/exam/items/short-answer";
import { isBlank } from "@/lib/exam/short-answer";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

export type ExamAnswerView = {
  questionId: string;
  stem: string;
  topic: string;
  answers: string[];
  correct: boolean;
  marked: boolean;
  accepted: string[];
  note?: string;
  need: number;
  explanation: string;
};

const FILTERS = [
  { id: "wrong", label: "Mistakes" },
  { id: "all", label: "All" },
  { id: "marked", label: "Marked" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

/** Every question of a finished exam with the learner's and the official answers. */
export function ExamAnswers({
  items,
  startWith,
  onAccept,
}: {
  items: ExamAnswerView[];
  /** Mistakes first, unless something else is asked for. */
  startWith?: Filter;
  onAccept: (questionId: string) => Promise<void>;
}) {
  const t = useT();
  const [filter, setFilter] = useState<Filter>(startWith ?? (items.some((i) => !i.correct) ? "wrong" : "all"));
  const shown = items
    .map((item, i) => ({ ...item, number: i + 1 }))
    .filter((i) => filter === "all" || (filter === "wrong" ? !i.correct : i.marked));
  const filters = FILTERS.filter((f) => f.id !== "marked" || items.some((i) => i.marked));

  return (
    <div>
      <div role="group" aria-label={t("Which questions to show")} className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "press min-h-11 rounded-full border px-4 text-small",
              filter === f.id
                ? "border-brand bg-brand-soft font-medium text-foreground"
                : "border-border-control bg-surface text-foreground hover:bg-fill",
            )}
          >
            {t(f.label)}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 text-body text-muted">
          {filter === "wrong" ? t("You got every question right.") : t("Nothing here.")}
        </p>
      ) : (
        <ul className="mt-6 border-b border-border">
          {shown.map((item) => {
            const blank = isBlank(item.answers);
            return (
              <li key={item.questionId} className="border-t border-border">
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-start gap-3 py-4 [&::-webkit-details-marker]:hidden">
                    <span className="mt-0.5 w-6 shrink-0 font-mono text-small tabular-nums text-muted">{item.number}</span>
                    <span className="min-w-0 flex-1">
                      <span lang="en" className="block text-body text-foreground">{item.stem}</span>
                      <Meaning text={item.stem} source={false} />
                      <span
                        className={cn(
                          "mt-1 flex items-center gap-1 text-small",
                          item.correct ? "text-success" : "text-danger",
                        )}
                      >
                        {item.correct ? (
                          <Check className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
                        ) : (
                          <X className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden />
                        )}
                        <span className="shrink-0">{item.correct ? t("Correct") : blank ? t("Not answered") : t("Incorrect")}</span>
                        <span className="ms-1 text-muted">{t(item.topic)}</span>
                      </span>
                    </span>
                    <ChevronDown
                      className="mt-1 h-5 w-5 shrink-0 text-muted transition-transform duration-(--dur-fast) group-open:rotate-180 motion-reduce:transition-none"
                      strokeWidth={1.5}
                      aria-hidden
                    />
                  </summary>
                  <div className="flex flex-col gap-4 pb-6 ps-9">
                    <Meaning text={item.stem} />
                    {!blank && (
                      <div>
                        <h3 className="text-small font-medium text-muted">{t("Your answer")}</h3>
                        <p className="mt-1 text-body wrap-anywhere text-foreground">
                          {item.answers.filter((a) => a.trim()).join("; ")}
                        </p>
                      </div>
                    )}
                    <OfficialAnswers accepted={item.accepted} note={item.note} need={item.need} />
                    {item.explanation && (
                      <div>
                        <h3 className="text-small font-medium text-muted">{t("Explanation")}</h3>
                        <Explanation text={item.explanation} className="text-body" />
                      </div>
                    )}
                    {!item.correct && !blank && <AcceptAnswer onAccept={() => onAccept(item.questionId)} />}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** The answers of a stored practice test: accepting one is saved and the scores are loaded again. */
export function SavedExamAnswers({ sessionId, items }: { sessionId: string; items: ExamAnswerView[] }) {
  const router = useRouter();
  return (
    <ExamAnswers
      items={items}
      onAccept={async (questionId) => {
        await postAccept(sessionId, questionId);
        router.refresh();
      }}
    />
  );
}
