"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  LogOut,
  RotateCw,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ItemRenderer } from "@/components/exam/items";
import { CaseStudyPanel } from "@/components/exam/case-study-panel";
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
  correct: boolean;
  partialScore: number;
  reveal: Reveal | null;
  progress: Progress;
};

type CurrentItem = {
  question: DeliverableQuestion;
  caseStudy: RunnerCaseStudy | null;
};

type RetryAction = "next" | "answer" | "finish";

type Phase = "loading" | "answering" | "submitting" | "revealed" | "finishing" | "error";

/** NCLEX-RN maximum testing time (5 hours), used for the simulation countdown. */
const SIMULATION_TIME_LIMIT_MS = 5 * 60 * 60 * 1000;

const PRIMARY_ACTION_ID = "exam-primary-action";

const MODE_LABEL: Record<ExamSessionMode, string> = {
  diagnostic: "Diagnostic",
  simulation: "NCLEX simulation",
  practice: "Practice",
  daily: "Daily review",
};

// ============================================================================
// Networking: JSON fetch with retry on network failures / 5xx / 429
// ============================================================================

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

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
      const error = new ApiError(message, res.status);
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

  // ---- keyboard ----------------------------------------------------------------
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.isComposing) return;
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

  // Move focus to the primary action after reveal so Enter/Space continue.
  useEffect(() => {
    if (phase === "revealed") document.getElementById(PRIMARY_ACTION_ID)?.focus();
  }, [phase]);

  // ---- render ------------------------------------------------------------------
  const question = item?.question ?? null;
  const isFlagged = question ? flagged.includes(question.id) : false;
  const canSubmit = phase === "answering" && question !== null && isAnswerable(question, value);
  const itemNumber = phase === "revealed" ? progress.answered : progress.answered + 1;
  const percent = progress.max > 0 ? (progress.answered / progress.max) * 100 : 0;
  const counter =
    progress.max > 0
      ? isAdaptive
        ? `Question ${itemNumber} · up to ${progress.max}`
        : `Question ${Math.min(itemNumber, progress.max)} of ${progress.max}`
      : `Question ${itemNumber}`;

  const clock = isSimulation ? (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 tabular-nums",
        remaining < 15 * 60 * 1000 && "text-amber-300",
      )}
      aria-label="Time remaining"
    >
      <Clock className="h-4 w-4" aria-hidden />
      {formatDuration(remaining)} left
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 tabular-nums text-muted" aria-label="Time elapsed">
      <Clock className="h-4 w-4" aria-hidden />
      {formatDuration(elapsed)}
    </span>
  );

  const flagButton = question && (
    <Button
      type="button"
      variant={isSimulation ? "ghost" : "secondary"}
      size="sm"
      onClick={toggleFlag}
      aria-pressed={isFlagged}
      title="Flag for review (F)"
      className={cn(
        isSimulation && "text-slate-100 hover:bg-slate-800",
        isFlagged && (isSimulation ? "text-amber-300" : "border-warning text-warning"),
      )}
    >
      <Flag className={cn("h-4 w-4", isFlagged && "fill-current")} aria-hidden />
      {isFlagged ? "Flagged" : "Flag"}
    </Button>
  );

  const header = isSimulation ? (
    <div className="-mx-1 rounded-xl bg-slate-900 px-4 py-3 text-sm text-slate-100 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-semibold tracking-wide">NCLEX-RN Simulation</span>
          <span className="text-slate-400">{counter}</span>
        </div>
        <div className="flex items-center gap-3">
          {clock}
          {flagButton}
          <Link
            href="/exam"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            onClick={(e) => {
              if (!window.confirm("Leave the exam? You can resume it later from the exam page.")) {
                e.preventDefault();
              }
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Exit
          </Link>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
        <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge tone="brand">{MODE_LABEL[mode]}</Badge>
          <span className="text-sm text-muted">{counter}</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {clock}
          {flagButton}
          <Link
            href="/exam"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-muted hover:bg-slate-100 hover:text-foreground"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Save &amp; exit
          </Link>
        </div>
      </div>
      <ProgressBar value={percent} />
    </div>
  );

  if (phase === "finishing") {
    return (
      <div className="flex flex-col gap-5">
        {header}
        <Card className="flex flex-col items-center gap-3 py-12 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-brand" aria-hidden />
          <p className="text-sm font-medium text-foreground">
            {timeUp ? "Time is up. Scoring your exam…" : "Scoring your session…"}
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {header}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-sm text-danger"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" aria-hidden />
            {error.message}
          </span>
          <Button type="button" variant="secondary" size="sm" onClick={retry}>
            <RotateCw className="h-4 w-4" aria-hidden />
            Retry
          </Button>
        </div>
      )}

      {!question ? (
        phase === "error" ? null : (
          <Card className="flex flex-col items-center gap-3 py-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand" aria-hidden />
            <p className="text-sm text-muted">Loading question…</p>
          </Card>
        )
      ) : (
        <div className={cn("grid gap-5", item?.caseStudy && "lg:grid-cols-2 lg:items-start")}>
          {item?.caseStudy && (
            <div className="lg:sticky lg:top-4">
              <CaseStudyPanel
                scenario={item.caseStudy.scenario}
                position={item.caseStudy.position ?? question.case_position ?? undefined}
                total={item.caseStudy.total}
              />
            </div>
          )}

          <div className="flex flex-col gap-4">
            <Card
              className={cn(
                "relative",
                phase === "loading" && "opacity-60",
                isSimulation && "rounded-xl",
              )}
              aria-busy={phase === "loading" || phase === "submitting"}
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
            </Card>

            {phase === "revealed" && result && (
              <Card
                className={cn(
                  "border-l-4",
                  result.correct
                    ? "border-l-success"
                    : result.partialScore > 0
                      ? "border-l-warning"
                      : "border-l-danger",
                )}
              >
                <div className="flex items-center gap-2">
                  {result.correct ? (
                    <CheckCircle2 className="h-5 w-5 text-success" aria-hidden />
                  ) : (
                    <XCircle
                      className={cn("h-5 w-5", result.partialScore > 0 ? "text-warning" : "text-danger")}
                      aria-hidden
                    />
                  )}
                  <p className="text-sm font-semibold text-foreground">
                    {result.correct
                      ? "Correct"
                      : result.partialScore > 0
                        ? `Partially correct · ${Math.round(result.partialScore * 100)}% credit`
                        : "Incorrect"}
                  </p>
                </div>
                {result.reveal?.rationale && (
                  <div className="mt-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted">Rationale</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-foreground">
                      {result.reveal.rationale}
                    </p>
                  </div>
                )}
              </Card>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="hidden text-xs text-muted sm:block">
                <kbd className="rounded border border-border px-1">Enter</kbd>{" "}
                {phase === "revealed" ? "next" : "submit"} ·{" "}
                <kbd className="rounded border border-border px-1">F</kbd> flag
              </p>
              {phase === "revealed" ? (
                <Button id={PRIMARY_ACTION_ID} type="button" onClick={goNext}>
                  Next question
                </Button>
              ) : (
                <Button
                  id={PRIMARY_ACTION_ID}
                  type="button"
                  onClick={() => void submit()}
                  disabled={!canSubmit}
                  aria-busy={phase === "submitting"}
                >
                  {(phase === "submitting" || phase === "loading") && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  )}
                  {isSimulation || !showFeedback ? "Submit & next" : "Submit answer"}
                </Button>
              )}
            </div>
            {isSimulation && (
              <p className="text-xs text-muted">
                As on the real NCLEX, answers are final once submitted and no feedback is shown until
                the end.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
