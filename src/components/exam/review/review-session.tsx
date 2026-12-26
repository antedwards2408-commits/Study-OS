"use client";

import { AskTutor } from "@/components/tutor/ask-tutor";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, X } from "lucide-react";
import { postAccept } from "@/components/exam/accept-answer";
import { gradeReview } from "@/app/(app)/exam/actions";
import { CaseStudyPanel } from "@/components/exam/case-study-panel";
import { ItemRenderer } from "@/components/exam/items";
import { FocusMessage, Key, exitClass } from "@/components/exam/session-chrome";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";
import type { CaseScenario, Question, QuestionResponse } from "@/types/exam";
import { useT } from "@/components/i18n/lang-provider";

export interface ReviewItem {
  /** Full question incl. answer + rationale (already answered by the learner). */
  question: Question;
  /** Learner's response to show against the key (same type as the question), if any. */
  lastResponse: QuestionResponse | null;
  categoryName: string;
  /** Case study chart the question belongs to, if any. */
  scenario: CaseScenario | null;
  lapses: number;
  flagged: boolean;
  missed: boolean;
}

type Grade = 1 | 2 | 3 | 4;

const GRADES: { grade: Grade; label: string; hint: string }[] = [
  { grade: 1, label: "Again", hint: "Didn't know" },
  { grade: 2, label: "Hard", hint: "With effort" },
  { grade: 3, label: "Good", hint: "Knew it" },
  { grade: 4, label: "Easy", hint: "Instantly" },
];

/**
 * One question at a time, full screen.
 * - Due cards (`resultsHref` null): try the question, show the answer, grade the recall.
 * - One session's mistakes (`resultsHref` set): answers shown, step back and forth.
 */
export function ReviewSession({
  items: loadedItems,
  sessionId = null,
  resultsHref,
  unavailable = 0,
}: {
  items: ReviewItem[];
  /** The session whose mistakes these are; null for due cards. */
  sessionId?: string | null;
  resultsHref: string | null;
  /** Questions left out because they are no longer in the question bank. */
  unavailable?: number;
}) {
  const t = useT();
  // Grading revalidates the route, which reloads `items` without the graded card.
  // Keep the first list so the position in it stays right.
  const [items] = useState(loadedItems);
  const browsing = resultsHref !== null;
  const exitHref = resultsHref ?? "/exam";

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(browsing);
  const [attempt, setAttempt] = useState<QuestionResponse | null>(null);
  const [counts, setCounts] = useState<Record<Grade, number>>({ 1: 0, 2: 0, 3: 0, 4: 0 });
  const [finished, setFinished] = useState(false);
  const [accepted, setAccepted] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const cardRef = useRef<HTMLDivElement>(null);

  const total = items.length;
  const current = items[index];
  const done = counts[1] + counts[2] + counts[3] + counts[4];

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= total) return;
      setIndex(next);
      setRevealed(browsing);
      setAttempt(null);
    },
    [browsing, total],
  );

  const grade = useCallback(
    (g: Grade) => {
      if (isPending || !revealed || finished || browsing) return;
      setError(null);
      startTransition(async () => {
        const result = await gradeReview({ questionId: current.question.id, grade: g }).catch(() => ({
          ok: false as const,
          error: "Couldn't save your review.",
        }));
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setCounts((c) => ({ ...c, [g]: c[g] + 1 }));
        if (index + 1 >= total) setFinished(true);
        else goTo(index + 1);
      });
    },
    [browsing, current, finished, goTo, index, isPending, revealed, total],
  );

  // Each new question starts at the top, and screen readers are taken to it. With answers
  // shown, the result panel takes focus on mount, so this also runs for the first question.
  const shown = useRef(browsing ? -1 : 0);
  useEffect(() => {
    if (shown.current === index && !finished) return;
    shown.current = index;
    window.scrollTo(0, 0);
    cardRef.current?.focus({ preventScroll: true });
  }, [index, finished]);

  // Keyboard: Space/Enter shows the answer, 1-4 grade it; arrows step through a session.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || finished || total === 0) return;
      const target = e.target as HTMLElement | null;
      if (browsing) {
        if (target?.closest("[role='tablist'], [role='tabpanel']")) return;
        const rtl = document.documentElement.dir === "rtl";
        if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) goTo(index + 1);
        if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) goTo(index - 1);
        return;
      }
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        if (target?.closest("button, a, [role='tabpanel']")) return; // focused controls handle it
        if (e.key === " " && target?.closest("input")) return; // Space ticks the option
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        grade(Number(e.key) as Grade);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [browsing, finished, goTo, grade, index, revealed, total]);

  const title = browsing ? t("Session review") : t("Mistake review");
  const position = t("Question {n} of {total}", { n: index + 1, total });

  const header = (
    <header className="bar sticky top-0 z-30 border-b border-border">
      <div className="page flex h-14 items-center gap-2">
        <Link href={exitHref} className={exitClass}>
          <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          <span className="sr-only">{browsing ? t("Back to results") : t("Exit review")}</span>
        </Link>
        <h1 className="truncate text-small tabular-nums text-foreground">
          {total === 0 || finished ? (
            title
          ) : (
            <>
              <span className="text-muted">{title}, </span>
              {position}
            </>
          )}
        </h1>
      </div>
      {total > 0 && (
        <ProgressBar
          value={((browsing ? index + 1 : done) / total) * 100}
          label={browsing ? t("Position in this review") : t("Questions reviewed")}
          className="absolute inset-x-0 -bottom-px rounded-none"
        />
      )}
    </header>
  );

  if (total === 0) {
    return (
      <>
        {header}
        <FocusMessage
          title={browsing ? t("Nothing to review") : t("Nothing due right now")}
          action={<LinkButton href={exitHref}>{browsing ? t("Back to results") : t("Back to Exam prep")}</LinkButton>}
        >
          {unavailable > 0
            ? t("The questions to review are no longer in the question bank.")
            : browsing
              ? t("You didn't miss or flag any questions in this session.")
              : t("Questions you miss come back here a day later, then less often as you remember them. Mistakes from an unfinished diagnostic appear once you finish it.")}
        </FocusMessage>
      </>
    );
  }

  if (finished) {
    return (
      <>
        {header}
        <FocusMessage
          ref={cardRef}
          title={t("You remembered {value} of {total}", { value: counts[3] + counts[4], total })}
          action={<LinkButton href="/exam">{t("Back to Exam prep")}</LinkButton>}
        >
          {t("New ones come back once more today. The ones you found hard return sooner than the rest.")}
        </FocusMessage>
      </>
    );
  }

  const q = current.question;
  const notes = [
    t(current.categoryName),
    browsing && !current.missed && t("answered correctly"),
    current.flagged && t("flagged"),
    current.lapses > 0 && 
      (current.lapses === 1 ? t("forgotten once before") : t("forgotten {count} times before", { count: current.lapses })),
  ].filter(Boolean);
  const columnClass = current.scenario ? undefined : "mx-auto w-full max-w-[720px]";

  return (
    <>
      {header}

      <main className="page flex-1 py-6 md:py-12">
        <div
          className={
            current.scenario
              ? "grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12"
              : columnClass
          }
        >
          {current.scenario && (
            <div className="min-w-0 lg:sticky lg:top-20">
              <CaseStudyPanel key={q.case_study_id} scenario={current.scenario} />
            </div>
          )}
          <div ref={cardRef} tabIndex={-1} role="group" aria-label={position} className="min-w-0 outline-none">
            <p className="mb-4 text-small text-muted">{t.list(notes.filter((note) => note !== false))}</p>
            <ItemRenderer
              key={q.id}
              question={q}
              value={revealed ? (attempt ?? current.lastResponse) : attempt}
              onChange={setAttempt}
              reveal={
                revealed
                  ? {
                      answer: q.answer,
                      rationale: q.rationale,
                      accepted: browsing && (!current.missed || accepted.includes(q.id)),
                      onAccept: sessionId
                        ? async () => {
                            await postAccept(sessionId, q.id);
                            setAccepted((ids) => [...ids, q.id]);
                          }
                        : undefined,
                    }
                  : null
              }
            />
            {revealed && (
              <div className="mt-4 flex flex-col items-start gap-1 text-small text-muted">
                <AskTutor question={q.stem} />
                {!browsing && !attempt && current.lastResponse && (
                  <p>{t("Marked against an earlier answer you gave to this question.")}</p>
                )}
                {q.references.length > 0 && (
                  <ul aria-label={t("References")} className="flex flex-col gap-1">
                    {q.references.map((ref, i) => (
                      <li key={i}>
                        {ref.url ? (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand-text underline underline-offset-4"
                          >
                            {ref.title}
                          </a>
                        ) : (
                          ref.title
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <div
        data-bottom-bar
        className="bar sticky bottom-0 z-20 border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <div className="page">
          <div className={cn("flex min-h-18 flex-col justify-center gap-2 py-3", columnClass)}>
            {error && (
              <p role="alert" className="flex items-center gap-2 text-small text-danger">
                <AlertTriangle className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />
                {t("{error} Choose again to retry.", { error: t(error) })}
              </p>
            )}
            {browsing ? (
              <div className="flex items-center justify-between gap-3">
                <Button variant="secondary" onClick={() => goTo(index - 1)} disabled={index === 0}>
                  {t("Previous")}
                </Button>
                {index + 1 < total ? (
                  <Button onClick={() => goTo(index + 1)}>{t("Next question")}</Button>
                ) : (
                  <LinkButton href={exitHref}>{t("Back to results")}</LinkButton>
                )}
              </div>
            ) : !revealed ? (
              <div className="flex items-center justify-end gap-6">
                <p className="me-auto hidden text-small text-muted md:pointer-fine:block">
                  {t.rich("{key} show answer", { key: <Key>{t("Enter")}</Key> })}
                </p>
                <Button onClick={() => setRevealed(true)} className="w-full sm:w-auto">
                  {t("Show answer")}
                </Button>
              </div>
            ) : (
              <div role="group" aria-labelledby="grade-title">
                <p id="grade-title" className="mb-2 text-small text-muted">
                  {t("How well did you know it?")}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {GRADES.map((g) => (
                    <button
                      key={g.grade}
                      type="button"
                      onClick={() => grade(g.grade)}
                      disabled={isPending}
                      className="press flex min-h-11 flex-col items-center justify-center rounded-xl bg-fill px-1 py-1.5 text-foreground hover:bg-fill-strong disabled:opacity-50"
                    >
                      <span className="text-body font-medium">
                        {t(g.label)}
                        <Key className="ms-2 hidden md:pointer-fine:inline">{g.grade}</Key>
                      </span>
                      <span className="text-caption font-normal">{t(g.hint)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
