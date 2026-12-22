"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Flag,
  Loader2,
  X,
} from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ItemRenderer } from "@/components/exam/items";
import { CaseStudyPanel } from "@/components/exam/case-study-panel";
import { UpgradePrompt } from "@/components/billing/upgrade-prompt";
import { cn } from "@/lib/utils";
import type {
  CaseScenario,
  DeliverableQuestion,
  ExamSessionMode,
  QuestionAnswer,
  QuestionResponse,
} from "@/types/exam";

// ============================================================================
// API shapes (see /api/exam/sessions/*)
// ============================================================================

type Progress = { answered: number; max: number };

type RunnerCaseStudy = {
  id?: string;
  title?: string;
  scenario: CaseScenario;
  position?: number;
  total?: number;
};

type NextResponse =
  | { done: false; question: DeliverableQuestion; caseStudy: RunnerCaseStudy | null; progress: Progress }
  | { done: true };

type Reveal = { answer: QuestionAnswer; rationale: string };

type AnswerResponse = {
  /** null in simulation/diagnostic, where the result is withheld until the end. */
  correct: boolean | null;
  partialScore: number | null;
  reveal: Reveal | null;
  progress: Progress;
};

type CurrentItem = {
  question: DeliverableQuestion;
  caseStudy: RunnerCaseStudy | null;
};

type RetryAction = "next" | "answer" | "finish";

type Phase = "blocked" | "loading" | "answering" | "submitting" | "revealed" | "finishing" | "error";

/** NCLEX-RN maximum testing time (5 hours), used for the simulation countdown. */
const SIMULATION_TIME_LIMIT_MS = 5 * 60 * 60 * 1000;

/** From here on the countdown is shown in the warning colour. */
const LOW_TIME_MS = 15 * 60 * 1000;

const exitClass =
  "press -ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-fill";

const PRIMARY_ACTION_ID = "exam-primary-action";

const MODE_LABEL: Record<ExamSessionMode, string> = {
  diagnostic: "Diagnostic",
  simulation: "Exam simulation",
  practice: "Practice",
  daily: "Daily practice",
};

// ============================================================================
// Networking: JSON fetch with retry on network failures / 5xx / 429
// ============================================================================

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: Record<string, unknown> | null = null,
  ) {
    super(message);
  }
}

type FreeLimit = { questionsUsed: number; freeLimit: number };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestJson<T>(url: string, init?: RequestInit, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) await sleep(600 * 2 ** (attempt - 1));
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "Content-Type": "application/json", ...init?.headers },
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
      if (res.ok && data) return data;
      const message =
        (data && typeof data.error === "string" && data.error) || `Request failed (${res.status}).`;
      const error = new ApiError(message, res.status, data as Record<string, unknown> | null);
      // Client errors are not transient: don't retry them.
      if (res.status < 500 && res.status !== 429) throw error;
      lastError = error;
    } catch (err) {
      if (err instanceof ApiError && err.status < 500 && err.status !== 429) throw err;
      lastError = err;
    }
  }
  throw lastError;
}

function describeError(err: unknown): string {
  if (err instanceof TypeError) return "Network error. Check your connection and try again.";
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

// ============================================================================
// Response helpers
// ============================================================================

function emptyResponse(question: DeliverableQuestion): QuestionResponse {
  switch (question.type) {
    case "mcq":
      return { type: "mcq", selected: null };
    case "sata":
      return { type: "sata", selected: [] };
    case "matrix":
      return { type: "matrix", selections: {} };
    case "bowtie":
      return { type: "bowtie", condition: null, actions: [], parameters: [] };
    case "drag_drop":
      return {
        type: "drag_drop",
        placements: Object.fromEntries(question.options.targets.map((t) => [t.id, null])),
      };
    case "highlight":
      return { type: "highlight", selected: [] };
  }
}

/** Whether the learner has given a complete enough answer to submit. */
function isAnswerable(question: DeliverableQuestion, response: QuestionResponse | null): boolean {
  if (!response || response.type !== question.type) return false;
  switch (response.type) {
    case "mcq":
      return response.selected !== null;
    case "sata":
    case "highlight":
      return response.selected.length > 0;
    case "matrix": {
      if (question.type !== "matrix") return false;
      return question.options.rows.every((row) => (response.selections[row.id] ?? []).length > 0);
    }
    case "bowtie": {
      if (question.type !== "bowtie") return false;
      return (
        response.condition !== null &&
        response.actions.length === question.options.actionCount &&
        response.parameters.length === question.options.parameterCount
      );
    }
    case "drag_drop":
      return Object.values(response.placements).every((v) => v !== null);
  }
}

function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit"].includes(type);
  }
  return false;
}

function flagsKey(sessionId: string) {
  return `exam:flags:${sessionId}`;
}

function readFlags(sessionId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(flagsKey(sessionId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

// ============================================================================
// Runner
// ============================================================================

export function SessionRunner({
  sessionId,
  mode,
  startedAt,
}: {
  sessionId: string;
  mode: ExamSessionMode;
  /** ISO timestamp the session started (server), for the clock. */
  startedAt: string;
}) {
  const router = useRouter();
  const showFeedback = mode === "practice" || mode === "daily";
  const isSimulation = mode === "simulation";
  const isAdaptive = mode === "simulation" || mode === "diagnostic";

  const [phase, setPhase] = useState<Phase>("loading");
  const [item, setItem] = useState<CurrentItem | null>(null);
  const [value, setValue] = useState<QuestionResponse | null>(null);
  const [progress, setProgress] = useState<Progress>({ answered: 0, max: 0 });
  const [result, setResult] = useState<AnswerResponse | null>(null);
  const [error, setError] = useState<{ message: string; action: RetryAction } | null>(null);
  const [flagged, setFlagged] = useState<string[]>(() => readFlags(sessionId));
  const [now, setNow] = useState(() => Date.now());
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const [freeLimit, setFreeLimit] = useState<FreeLimit | null>(null);
  const pathname = usePathname();

  const busy = useRef(false);
  const itemShownAt = useRef(0);
  const pendingAnswer = useRef<string | null>(null);
  const flaggedRef = useRef(flagged);
  const sessionStart = new Date(startedAt).getTime();

  // ---- flags -------------------------------------------------------------
  useEffect(() => {
    flaggedRef.current = flagged;
    try {
      window.sessionStorage.setItem(flagsKey(sessionId), JSON.stringify(flagged));
    } catch {
      // Storage may be unavailable (private mode); flags are best-effort.
    }
  }, [flagged, sessionId]);

  const toggleFlag = useCallback(() => {
    const id = item?.question.id;
    if (!id) return;
    setFlagged((prev) => (prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]));
  }, [item]);

  // ---- finish ------------------------------------------------------------
  const finish = useCallback(async () => {
    setPhase("finishing");
    setError(null);
    const flags = flaggedRef.current;
    const query = flags.length > 0 ? `?flagged=${encodeURIComponent(flags.join(","))}` : "";
    const resultsUrl = `/exam/sessions/${sessionId}/results${query}`;
    try {
      await requestJson(`/api/exam/sessions/${sessionId}/finish`, { method: "POST" });
      router.replace(resultsUrl);
    } catch (err) {
      // 409 = already finished (e.g. a retried request); results are ready either way.
      if (err instanceof ApiError && err.status === 409) {
        router.replace(resultsUrl);
        return;
      }
      busy.current = false;
      setPhase("error");
      setError({ message: describeError(err), action: "finish" });
    }
  }, [router, sessionId]);

  // ---- load next -----------------------------------------------------------
  const loadNext = useCallback(async () => {
    try {
      const data = await requestJson<NextResponse>(`/api/exam/sessions/${sessionId}/next`);
      if (data.done) {
        await finish();
        return;
      }
      setItem({ question: data.question, caseStudy: data.caseStudy });
      setValue(emptyResponse(data.question));
      setProgress(data.progress);
      setResult(null);
      setError(null);
      setPhase("answering");
      itemShownAt.current = Date.now();
      busy.current = false;
    } catch (err) {
      busy.current = false;
      setPhase("error");
      setError({ message: describeError(err), action: "next" });
    }
  }, [finish, sessionId]);

  const goNext = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setPhase("loading");
    void loadNext();
  }, [loadNext]);

  // Initial load.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    busy.current = true;
    void loadNext();
  }, [loadNext]);

  // ---- submit --------------------------------------------------------------
  /** Sends a prepared answer body. Kept in a ref so a failed send can be retried verbatim. */
  const sendAnswer = useCallback(
    async (body: string) => {
      try {
        const data = await requestJson<AnswerResponse>(`/api/exam/sessions/${sessionId}/answer`, {
          method: "POST",
          body,
        });
        pendingAnswer.current = null;
        setProgress(data.progress);
        if (showFeedback) {
          setResult(data);
          setPhase("revealed");
          busy.current = false;
        } else {
          setPhase("loading");
          await loadNext();
        }
      } catch (err) {
        // 402 = free plan limit reached: show the upgrade prompt instead of an error.
        if (err instanceof ApiError && err.status === 402) {
          const body = err.body ?? {};
          setFreeLimit({
            questionsUsed: typeof body.questionsUsed === "number" ? body.questionsUsed : 0,
            freeLimit: typeof body.freeLimit === "number" ? body.freeLimit : 0,
          });
          setPhase("blocked");
          return; // busy stays locked: nothing more can be submitted on this plan.
        }
        // 409 = this item was already recorded (a retried request reached the server); move on.
        if (err instanceof ApiError && err.status === 409) {
          pendingAnswer.current = null;
          setPhase("loading");
          await loadNext();
          return;
        }
        busy.current = false;
        setPhase("error");
        setError({ message: describeError(err), action: "answer" });
      }
    },
    [loadNext, sessionId, showFeedback],
  );

  const submit = useCallback(async () => {
    if (busy.current || phase !== "answering" || !item || !value) return;
    if (!isAnswerable(item.question, value)) return;
    busy.current = true;
    setPhase("submitting");
    setError(null);
    const timeMs = Math.max(0, Date.now() - itemShownAt.current);
    const body = JSON.stringify({ questionId: item.question.id, response: value, timeMs });
    pendingAnswer.current = body;
    await sendAnswer(body);
  }, [item, phase, sendAnswer, value]);

  const retry = useCallback(() => {
    if (busy.current || !error) return;
    busy.current = true;
    setError(null);
    if (error.action === "finish") {
      void finish();
    } else if (error.action === "answer" && pendingAnswer.current) {
      setPhase("submitting");
      void sendAnswer(pendingAnswer.current);
    } else {
      setPhase("loading");
      void loadNext();
    }
  }, [error, finish, loadNext, sendAnswer]);

  // ---- clock -----------------------------------------------------------------
  // Ticks once a second. In a simulation it also ends the exam when the time limit
  // passes (once nothing is in flight, so an in-progress answer is recorded first).
  const timeUpHandled = useRef(false);
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (
        isSimulation &&
        !timeUpHandled.current &&
        !busy.current &&
        current - sessionStart >= SIMULATION_TIME_LIMIT_MS
      ) {
        timeUpHandled.current = true;
        busy.current = true;
        void finish();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [finish, isSimulation, sessionStart]);

  const elapsed = now - sessionStart;
  const remaining = SIMULATION_TIME_LIMIT_MS - elapsed;
  const timeUp = isSimulation && remaining <= 0;

  // ---- focus -------------------------------------------------------------------
  // Each new question starts at the top, and screen readers are taken to it.
  const questionId = item?.question.id;
  const shownQuestion = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!questionId || shownQuestion.current === questionId) return;
    const first = shownQuestion.current === undefined;
    shownQuestion.current = questionId;
    if (first) return;
    window.scrollTo(0, 0);
    questionRef.current?.focus({ preventScroll: true });
  }, [questionId]);

  // ---- keyboard ----------------------------------------------------------------
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.isComposing || leaveDialog.current?.open) return;
      const typing = isTypingTarget(event.target);
      if (event.key === "Enter") {
        const withModifier = event.metaKey || event.ctrlKey;
        if (typing && !withModifier) return;
        // Let focused buttons/links handle plain Enter natively (avoids double actions).
        const target = event.target as HTMLElement | null;
        if (!withModifier && target && (target.tagName === "BUTTON" || target.tagName === "A")) return;
        if (phase === "answering") {
          event.preventDefault();
          void submit();
        } else if (phase === "revealed") {
          event.preventDefault();
          goNext();
        }
        return;
      }
      if (typing || event.metaKey || event.ctrlKey) return;
      if (event.key === "f" || event.key === "F") {
        if (phase === "answering" || phase === "revealed" || phase === "submitting") {
          event.preventDefault();
          toggleFlag();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, phase, submit, toggleFlag]);

  // ---- render ------------------------------------------------------------------
  const question = item?.question ?? null;
  const isFlagged = question ? flagged.includes(question.id) : false;
  const canSubmit = phase === "answering" && question !== null && isAnswerable(question, value);
  const itemNumber = phase === "revealed" ? progress.answered : progress.answered + 1;
  const percent = progress.max > 0 ? (progress.answered / progress.max) * 100 : 0;
  const counter =
    progress.max > 0
      ? isAdaptive
        ? `Question ${itemNumber}, up to ${progress.max}`
        : `Question ${Math.min(itemNumber, progress.max)} of ${progress.max}`
      : `Question ${itemNumber}`;

  const lowTime = isSimulation && remaining < LOW_TIME_MS;

  const header = (
    <header className="bar sticky top-0 z-30 border-b border-border">
      <div className="page flex h-14 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {isSimulation ? (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => leaveDialog.current?.showModal()}
              className={exitClass}
            >
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              <span className="sr-only">Leave exam</span>
            </button>
          ) : (
            <Link href="/exam" className={exitClass}>
              <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              <span className="sr-only">Exit session</span>
            </Link>
          )}
          <h1 className="truncate text-small tabular-nums text-foreground">
            <span className="hidden text-muted sm:inline">{MODE_LABEL[mode]}, </span>
            {isAdaptive && progress.max > 0 ? (
              <>
                <span className="sr-only sm:not-sr-only">{counter}</span>
                <span aria-hidden className="sm:hidden">
                  {itemNumber} of up to {progress.max}
                </span>
              </>
            ) : (
              counter
            )}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <p className={cn("font-mono text-small tabular-nums", lowTime ? "text-warning" : "text-muted")}>
            <span className="sr-only">{isSimulation ? "Time left " : "Time spent "}</span>
            {formatDuration(isSimulation ? remaining : elapsed)}
            {isSimulation && (
              <span aria-hidden className="hidden sm:inline">
                {" left"}
              </span>
            )}
          </p>
          {question && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleFlag}
              aria-pressed={isFlagged}
              title="Flag for review (F)"
            >
              <Flag
                className={cn("h-4 w-4", isFlagged && "fill-current text-brand-text")}
                strokeWidth={1.5}
                aria-hidden
              />
              <span className={cn(isSimulation && "sr-only sm:not-sr-only")}>
                {isFlagged ? "Flagged" : "Flag"}
              </span>
            </Button>
          )}
        </div>
      </div>
      <ProgressBar value={percent} label="Questions answered" className="absolute inset-x-0 -bottom-px rounded-none" />
    </header>
  );

  if (phase === "blocked" && freeLimit) {
    return (
      <>
        {header}
        <main className="page flex-1 py-8 md:py-12">
          <div className="mx-auto max-w-[720px]">
            <UpgradePrompt
              questionsUsed={freeLimit.questionsUsed}
              freeLimit={freeLimit.freeLimit}
              next={pathname}
            />
          </div>
        </main>
        {leaveSheet()}
      </>
    );
  }

  if (phase === "finishing") {
    return (
      <>
        {header}
        <Waiting>{timeUp ? "Time is up. Scoring your exam…" : "Scoring your session…"}</Waiting>
        {leaveSheet()}
      </>
    );
  }

  function leaveSheet() {
    return (
      <dialog
        ref={leaveDialog}
        aria-labelledby="leave-title"
        className="sheet"
        onClick={(event) => {
          if (event.target === event.currentTarget) leaveDialog.current?.close();
        }}
      >
        <div>
          <h2 id="leave-title" className="text-title-2 text-foreground">
            Leave the exam?
          </h2>
          <p className="mt-2 text-body text-muted">
            Your submitted answers are saved, but a choice you haven&apos;t submitted is not. You can
            resume from Exam prep. The clock keeps running while you are away.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button type="button" onClick={() => leaveDialog.current?.close()}>
              Keep going
            </Button>
            <LinkButton href="/exam" variant="secondary">
              Leave exam
            </LinkButton>
          </div>
        </div>
      </dialog>
    );
  }

  const caseStudy = item?.caseStudy ?? null;
  const columnClass = caseStudy ? undefined : "mx-auto w-full max-w-[720px]";

  return (
    <>
      {header}

      <main className="page flex-1 py-6 md:py-12">
        {error && !question && (
          <div
            role="alert"
            className={cn(
              "mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-danger-soft p-4 text-body text-danger",
              columnClass,
            )}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />
              {error.message}
            </span>
            <Button type="button" variant="secondary" size="sm" onClick={retry}>
              Try again
            </Button>
          </div>
        )}

        {!question ? (
          phase === "error" ? null : (
            <Waiting>Loading question…</Waiting>
          )
        ) : (
          <div
            className={
              caseStudy
                ? "grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12"
                : columnClass
            }
          >
            {caseStudy && (
              <div className="min-w-0 lg:sticky lg:top-20">
                <CaseStudyPanel
                  scenario={caseStudy.scenario}
                  position={caseStudy.position ?? question.case_position ?? undefined}
                  total={caseStudy.total}
                />
              </div>
            )}

            <div
              ref={questionRef}
              tabIndex={-1}
              role="group"
              aria-label={counter}
              aria-busy={phase === "loading" || phase === "submitting"}
              className={cn("min-w-0 outline-none", phase === "loading" && "opacity-60")}
            >
              <ItemRenderer
                key={question.id}
                question={question}
                value={value}
                onChange={(next: QuestionResponse) => {
                  if (phase === "answering") setValue(next);
                }}
                disabled={phase !== "answering"}
                reveal={showFeedback && result?.reveal ? result.reveal : undefined}
              />
            </div>
          </div>
        )}
      </main>

      {question && (
        <div data-bottom-bar className="bar sticky bottom-0 z-20 border-t border-border pb-[env(safe-area-inset-bottom)]">
          <div className="page">
            <div
              className={cn(
                "flex min-h-18 flex-col justify-center gap-2 py-3 sm:flex-row sm:items-center sm:justify-end sm:gap-6",
                columnClass,
              )}
            >
              {error ? (
                <p role="alert" className="flex items-center gap-2 text-small text-danger sm:mr-auto">
                  <AlertTriangle className="h-5 w-5 shrink-0" strokeWidth={1.5} aria-hidden />
                  {error.message}
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-small text-muted sm:mr-auto">
                  {!showFeedback && <p>Answers are final. Results come at the end.</p>}
                  <p className="hidden md:pointer-fine:block">
                    <Key>Enter</Key> {phase === "revealed" ? "next" : "submit"}
                    <Key className="ml-4">F</Key> flag
                  </p>
                </div>
              )}
              {error ? (
                <Button type="button" onClick={retry} className="w-full sm:w-auto">
                  Try again
                </Button>
              ) : phase === "revealed" ? (
                <Button
                  id={PRIMARY_ACTION_ID}
                  type="button"
                  onClick={goNext}
                  className="w-full sm:w-auto"
                >
                  Next question
                </Button>
              ) : (
                <Button
                  id={PRIMARY_ACTION_ID}
                  type="button"
                  onClick={() => void submit()}
                  disabled={!canSubmit}
                  aria-busy={phase === "submitting"}
                  className="w-full sm:w-auto"
                >
                  {(phase === "submitting" || phase === "loading") && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  {showFeedback ? "Submit answer" : "Submit and continue"}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      {leaveSheet()}
    </>
  );
}

function Waiting({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex flex-1 items-center justify-center gap-3 py-24 text-body text-muted">
      <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} aria-hidden />
      {children}
    </div>
  );
}

function Key({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd className={cn("rounded-lg border border-border bg-surface px-1.5 py-0.5 font-mono text-caption", className)}>
      {children}
    </kbd>
  );
}
