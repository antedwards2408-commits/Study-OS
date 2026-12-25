"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { AlertTriangle, Bookmark, ChevronUp, Loader2, X } from "lucide-react";
import { ItemRenderer } from "@/components/exam/items";
import { exitClass } from "@/components/exam/session-chrome";
import { Button, LinkButton } from "@/components/ui/button";
import { isBlank } from "@/lib/exam/short-answer";
import { cn } from "@/lib/utils";
import type { DraftChanges, OpenPracticeExam } from "@/lib/exam/practice-exams";
import { useT } from "@/components/i18n/lang-provider";

// A whole practice test on one screen: move freely, mark questions for review, check the
// overview, then submit everything. Answers are saved as you go and scored only at the end.

const SAVE_AFTER_MS = 1500;

function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${h > 0 ? `${h}:` : ""}${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

async function post(sessionId: string, action: "draft" | "submit", body: string, keepalive = false) {
  const res = await fetch(`/api/exam/sessions/${sessionId}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive,
  });
  if (res.ok) return;
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  throw Object.assign(new Error(data?.error || "Something went wrong."), { status: res.status });
}

export function PracticeExamRunner({ exam }: { exam: OpenPracticeExam }) {
  const t = useT();
  const router = useRouter();
  const { sessionId, questions } = exam;
  const [draft, setDraft] = useState(exam.draft);
  const [marked, setMarked] = useState(exam.marked);
  /** Position in the exam; `questions.length` is the "Check your work" page. */
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(exam.elapsedMs);
  const [clockShown, setClockShown] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; needsPass: boolean } | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  const navigator = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLDivElement>(null);

  const answered = (id: string) => !isBlank(draft[id] ?? []);
  const reviewing = index >= questions.length;
  const question = reviewing ? null : questions[index];
  const left = questions.filter((q) => !answered(q.id)).length;

  // ---- clock: only runs while the exam is on screen ----------------------------
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setElapsed((ms) => ms + 1000);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // ---- saving ------------------------------------------------------------------
  // Only changes are sent. The browser can show an old copy of this page (Back button, a second
  // tab), and that must never replace newer answers.
  const pending = useRef<Pick<DraftChanges, "answers" | "marks">>({ answers: {}, marks: {} });
  const sending = useRef<Promise<void> | null>(null);
  const time = useRef(elapsed);
  const done = useRef(false);
  useEffect(() => {
    time.current = elapsed;
  });

  /** Sends what changed; if that fails, it stays waiting for the next try. */
  const send = useCallback(
    (action: "draft" | "submit", leaving = false): Promise<void> => {
      const changes = pending.current;
      pending.current = { answers: {}, marks: {} };
      return post(sessionId, action, JSON.stringify({ ...changes, elapsedMs: time.current }), leaving).catch((err) => {
        pending.current = {
          answers: { ...changes.answers, ...pending.current.answers },
          marks: { ...changes.marks, ...pending.current.marks },
        };
        throw err;
      });
    },
    [sessionId],
  );

  /** One save at a time, so they arrive in order; only leaving the page doesn't wait. */
  const save = useCallback(
    async (leaving = false) => {
      if (done.current) return;
      if (!leaving) await sending.current;
      if (done.current) return;
      const run = send("draft", leaving).then(
        () => setUnsaved(false),
        () => setUnsaved(true),
      );
      sending.current = run;
      await run;
    },
    [send],
  );

  /** Picks up answers given in another tab or on another device. */
  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/exam/sessions/${sessionId}/draft`, { cache: "no-store" });
      if (!res.ok || done.current) return;
      const now = (await res.json()) as Pick<OpenPracticeExam, "draft" | "marked" | "elapsedMs"> & { finished: boolean };
      if (now.finished) {
        done.current = true;
        router.replace(`/exam/sessions/${sessionId}/results`);
        return;
      }
      const { answers, marks } = pending.current;
      setDraft({ ...now.draft, ...answers });
      setMarked([...now.marked.filter((id) => marks[id] !== false), ...Object.keys(marks).filter((id) => marks[id] && !now.marked.includes(id))]);
      setElapsed((ms) => Math.max(ms, now.elapsedMs));
    } catch {
      // Offline: carry on with what is on screen.
    }
  }, [router, sessionId]);

  const saveTimer = useRef<number | undefined>(undefined);
  function changed() {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  function setAnswers(id: string, answers: string[]) {
    pending.current.answers[id] = answers;
    setDraft((prev) => ({ ...prev, [id]: answers }));
    changed();
  }

  useEffect(() => {
    void refresh();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void save(true);
      else void (sending.current ?? Promise.resolve()).then(refresh);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(saveTimer.current);
      void save(true);
    };
  }, [refresh, save]);

  // ---- moving ------------------------------------------------------------------
  const goTo = useCallback((next: number) => {
    navigator.current?.close();
    setIndex(next);
  }, []);

  // Each new question starts at the top, and screen readers are taken to it.
  const shown = useRef(0);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [index]);

  function toggleMark(id: string) {
    const on = !marked.includes(id);
    pending.current.marks[id] = on;
    setMarked((prev) => (on ? [...prev, id] : prev.filter((m) => m !== id)));
    changed();
  }

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      window.clearTimeout(saveTimer.current);
      await sending.current;
      await send("submit");
      done.current = true;
      router.replace(`/exam/sessions/${sessionId}/results`);
    } catch (err) {
      setSubmitting(false);
      setError({
        message:
          err instanceof TypeError
            ? "We couldn't reach the server. Your answers are still here. Check your connection and submit again."
            : err instanceof Error
              ? err.message
              : "Something went wrong.",
        needsPass: (err as { status?: number }).status === 402,
      });
    }
  }

  const isMarked = question ? marked.includes(question.id) : false;

  return (
    <>
      <header className="bar sticky top-0 z-30 border-b border-border">
        <div className="page grid h-14 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Link href="/practice-tests" className={exitClass}>
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              <span className="sr-only">{t("Save and leave")}</span>
            </Link>
            <h1 className="truncate text-small font-medium text-foreground">{exam.title}</h1>
          </div>
          <button
            type="button"
            onClick={() => setClockShown((on) => !on)}
            className="press flex min-h-11 items-center gap-2 rounded-full px-3 text-small text-muted hover:bg-fill"
          >
            {clockShown && (
              <span className="font-mono tabular-nums text-foreground">
                <span className="sr-only">{t("Time spent")}{" "}</span>
                {clock(elapsed)}
              </span>
            )}
            {clockShown ? t("Hide") : t("Show time")}
          </button>
          <p role="status" className="truncate text-end text-caption text-warning">
            {unsaved && t("Not saved yet")}
          </p>
        </div>
      </header>

      <main className="page flex-1 py-6 md:py-12">
        <div ref={main} tabIndex={-1} className="mx-auto w-full max-w-[720px] outline-none">
          {question ? (
            <>
              <div className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-3">
                <h2 className="flex items-center gap-3 text-body font-medium text-foreground">
                  <span
                    aria-hidden
                    className="grid h-8 min-w-8 place-items-center rounded-lg bg-foreground px-2 font-mono text-small tabular-nums text-background"
                  >
                    {index + 1}
                  </span>
                  <span className="sr-only">
                    {t("Question {n} of {total}", { n: index + 1, total: questions.length })}
                  </span>
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleMark(question.id)}
                  aria-pressed={isMarked}
                >
                  <Bookmark
                    className={cn("h-4 w-4", isMarked && "fill-current text-brand-text")}
                    strokeWidth={1.5}
                    aria-hidden
                  />
                  {t("Mark for review")}
                </Button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault(); // Enter in the answer box
                  goTo(index + 1);
                }}
              >
                <ItemRenderer
                  key={question.id}
                  question={question}
                  value={{ type: "short_answer", answers: draft[question.id] ?? [] }}
                  onChange={(next) => {
                    if (next.type === "short_answer") {
                      setAnswers(question.id, next.answers);
                    }
                  }}
                />
                {/* Without a submit button, Enter does nothing when there are two boxes. */}
                <button type="submit" hidden />
              </form>
            </>
          ) : (
            <>
              <h2 className="text-title-1 text-foreground">{t("Check your work")}</h2>
              <p className="mt-2 max-w-prose text-body text-muted">
                {left > 0
                  ? t(
                      left === 1
                        ? "1 question has no answer and will count as wrong."
                        : "{left} questions have no answer and will count as wrong.",
                      { left },
                    )
                  : t("Every question has an answer.")}{" "}
                {t("Go back to any question, or submit to see your score. You pass with {need} of {questions}.", { need: exam.need, questions: questions.length })}
              </p>
              <div className="mt-8">
                <QuestionGrid
                  ids={questions.map((q) => q.id)}
                  answered={answered}
                  marked={marked}
                  current={-1}
                  onPick={goTo}
                />
              </div>
              {error && (
                <div role="alert" className="mt-8 flex flex-col items-start gap-3 rounded-2xl bg-danger-soft p-4">
                  <p className="flex items-center gap-2 text-body text-danger">
                    <AlertTriangle className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />
                    {t(error.message)}
                  </p>
                  {error.needsPass && (
                    <LinkButton href="/pricing" variant="secondary" size="sm">
                      {t("Get full access")}
                    </LinkButton>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <div
        data-bottom-bar
        className="bar sticky bottom-0 z-20 border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <div className="page grid min-h-18 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <p className="hidden text-small text-muted sm:block">
            {t.rich("{answered} of {total} answered", {
              answered: <span className="font-mono tabular-nums">{questions.length - left}</span>,
              total: <span className="font-mono tabular-nums">{questions.length}</span>,
            })}
          </p>
          {reviewing ? (
            <span aria-hidden />
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={() => navigator.current?.showModal()}
              aria-haspopup="dialog"
              className="justify-self-start whitespace-nowrap sm:justify-self-center"
            >
              <span dir="ltr" className="font-mono tabular-nums" aria-hidden>
                {index + 1} / {questions.length}
              </span>
              <span className="sr-only">
                {t("Question {n} of {total}", { n: index + 1, total: questions.length })}
              </span>
              <ChevronUp className="h-4 w-4" strokeWidth={1.5} aria-hidden />
            </Button>
          )}
          <div className="flex justify-end gap-2">
            {index > 0 && (
              <Button type="button" variant="secondary" onClick={() => goTo(index - 1)} disabled={submitting}>
                {t("Back")}
              </Button>
            )}
            {reviewing ? (
              <Button type="button" onClick={() => void submit()} disabled={submitting} aria-busy={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                {submitting ? t("Scoring…") : t("Submit")}
              </Button>
            ) : (
              <Button type="button" onClick={() => goTo(index + 1)}>
                {t("Next")}
              </Button>
            )}
          </div>
        </div>
      </div>

      <NavigatorSheet
        ref={navigator}
        title={exam.title}
        ids={questions.map((q) => q.id)}
        answered={answered}
        marked={marked}
        current={index}
        onPick={goTo}
      />
    </>
  );
}

type GridProps = {
  ids: string[];
  answered: (id: string) => boolean;
  marked: string[];
  current: number;
  onPick: (index: number) => void;
};

function NavigatorSheet({ ref, title, ...grid }: GridProps & { ref: RefObject<HTMLDialogElement | null>; title: string }) {
  const t = useT();
  return (
    <dialog
      ref={ref}
      aria-labelledby="navigator-title"
      className="sheet"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-4">
          <h2 id="navigator-title" className="text-title-3 text-foreground">
            {title}
          </h2>
          <button
            type="button"
            onClick={(event) => event.currentTarget.closest("dialog")?.close()}
            className="press -me-3 inline-flex h-11 w-11 items-center justify-center rounded-full text-foreground hover:bg-fill"
          >
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            <span className="sr-only">{t("Close")}</span>
          </button>
        </div>
        <div className="mt-4">
          <QuestionGrid {...grid} />
        </div>
        <div className="mt-6 flex justify-center">
          <Button type="button" variant="secondary" onClick={() => grid.onPick(grid.ids.length)}>
            {t("Go to review page")}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/** Every question as a square: filled when answered, dashed when not, a bookmark when marked. */
function QuestionGrid({ ids, answered, marked, current, onPick }: GridProps) {
  const t = useT();
  return (
    <>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-small text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-4 w-4 rounded-[4px] border border-brand bg-brand-soft" />
          {t("Answered")}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-4 w-4 rounded-[4px] border border-dashed border-border-control" />
          {t("Not answered")}
        </li>
        <li className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 fill-current text-brand-text" strokeWidth={1.5} aria-hidden />
          {t("For review")}
        </li>
      </ul>
      <ol className="mt-6 grid grid-cols-5 gap-3 sm:grid-cols-[repeat(auto-fill,3rem)]">
        {ids.map((id, i) => {
          const done = answered(id);
          const forReview = marked.includes(id);
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => onPick(i)}
                aria-current={i === current ? "step" : undefined}
                aria-label={[
                  t("Question {n}", { n: i + 1 }),
                  done ? t("answered") : t("not answered"),
                  forReview && t("marked for review"),
                ]
                  .filter(Boolean)
                  .join(", ")}
                className={cn(
                  "press relative grid h-12 w-full place-items-center rounded-lg border font-mono text-body tabular-nums text-foreground",
                  done ? "border-brand bg-brand-soft" : "border-dashed border-border-control bg-surface hover:bg-fill",
                  i === current && "ring-2 ring-foreground ring-offset-2",
                )}
              >
                {i + 1}
                {forReview && (
                  <Bookmark
                    className="absolute -top-1.5 end-1 h-4 w-4 fill-current text-brand-text"
                    strokeWidth={1.5}
                    aria-hidden
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
