"use client";

import Link from "next/link";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import { ShortAnswerItem } from "@/components/exam/items/short-answer";
import { exitClass } from "@/components/exam/session-chrome";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { isBlank } from "@/lib/exam/short-answer";
import type { TeaserQuestion } from "@/lib/exam/teaser";
import { TeaserScore } from "./teaser-score";
import { readTeaser, resetTeaser, subscribeTeaser, updateTeaser } from "./teaser-store";
import { EnglishNote } from "@/components/i18n/english-note";
import { useT } from "@/components/i18n/lang-provider";

/** Five questions, one at a time, then the score. Everything stays in this browser tab. */
export function Teaser({ questions }: { questions: TeaserQuestion[] }) {
  const t = useT();
  const { index, answers, counted } = useSyncExternalStore(subscribeTeaser, readTeaser.live, readTeaser.server);
  const main = useRef<HTMLDivElement>(null);

  // Each new question, and the score, starts at the top; screen readers are taken to it.
  const shown = useRef<number | null>(null);
  useEffect(() => {
    if (shown.current !== null && shown.current !== index) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
    shown.current = index;
  }, [index]);

  if (index >= questions.length) {
    return (
      <TeaserScore
        ref={main}
        questions={questions}
        answers={answers}
        counted={counted}
        onCount={(id) => updateTeaser((s) => ({ ...s, counted: [...s.counted, id] }))}
        onRestart={resetTeaser}
      />
    );
  }

  const question = questions[index];
  const given = answers[question.id] ?? [];
  const last = index === questions.length - 1;
  const goTo = (next: number) => updateTeaser((s) => ({ ...s, index: next }));

  return (
    <div data-calm className="flex min-h-dvh flex-col">
      <header className="wood sticky top-0 z-30">
        <div className="page flex h-14 items-center gap-2">
          <Link href="/" className={exitClass}>
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            <span className="sr-only">{t("Leave the diagnostic")}</span>
          </Link>
          <h1 className="text-small text-muted">
            {t("Free diagnostic")},{" "}
            <span className="tabular-nums text-foreground">
              {t("Question {n} of {total}", { n: index + 1, total: questions.length })}
            </span>
          </h1>
        </div>
        <ProgressBar value={((index + 1) / questions.length) * 100} label={t("Progress")} />
      </header>

      <form
        className="flex flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          goTo(index + 1);
        }}
      >
        <main className="page flex-1 py-8 md:py-16">
          <div ref={main} tabIndex={-1} className="mx-auto w-full max-w-[720px] outline-none">
            <EnglishNote className="mb-6" />
            <ShortAnswerItem
              key={question.id}
              question={question.question}
              value={{ type: "short_answer", answers: given }}
              onChange={(next) =>
                updateTeaser((s) => ({ ...s, answers: { ...s.answers, [question.id]: next.answers } }))
              }
            />
          </div>
        </main>
        <div data-bottom-bar className="bar sticky bottom-0 z-20 border-t border-border pb-[env(safe-area-inset-bottom)]">
          <div className="page flex min-h-18 items-center justify-end gap-2 py-3">
            {index > 0 && (
              <Button type="button" variant="secondary" onClick={() => goTo(index - 1)}>
                {t("Back")}
              </Button>
            )}
            <Button type="submit">{isBlank(given) ? t("I don't know") : last ? t("See my score") : t("Next")}</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
