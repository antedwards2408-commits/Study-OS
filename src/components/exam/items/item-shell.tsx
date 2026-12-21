"use client";

import { Check, CircleAlert, CircleCheck, CircleX, Lightbulb, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { scoreResponse } from "@/lib/exam/scoring";
import { cn } from "@/lib/utils";
import type { DeliverableQuestion, Question, QuestionResponse, ScoreResult } from "@/types/exam";
import type { ItemReveal } from "./types";

// Shared building blocks for the exam item components (mcq, sata, matrix, highlight).

/**
 * Visual state of one selectable thing.
 * - idle / selected: before reveal
 * - correct: selected and in the key; incorrect: selected but not in the key
 * - missed: in the key but not selected; neutral: neither (after reveal)
 */
export type MarkState = "idle" | "selected" | "correct" | "incorrect" | "missed" | "neutral";

export function markState(selected: boolean, inKey: boolean, revealed: boolean): MarkState {
  if (!revealed) return selected ? "selected" : "idle";
  if (selected) return inKey ? "correct" : "incorrect";
  return inKey ? "missed" : "neutral";
}

/** Border/background classes for a choice row/tile in each mark state. */
export const markClasses: Record<MarkState, string> = {
  idle: "border-border bg-surface hover:border-slate-300 hover:bg-slate-50",
  selected: "border-brand bg-brand-soft ring-1 ring-brand",
  correct: "border-success bg-green-50 ring-1 ring-success",
  incorrect: "border-danger bg-red-50 ring-1 ring-danger",
  missed: "border-success border-dashed bg-surface",
  neutral: "border-border bg-surface opacity-70",
};

/** Screen-reader text appended to a choice after reveal. */
export function markLabel(state: MarkState): string | null {
  switch (state) {
    case "correct":
      return "Your answer, correct";
    case "incorrect":
      return "Your answer, incorrect";
    case "missed":
      return "Correct answer, not selected";
    default:
      return null;
  }
}

/** Small trailing icon + visible caption for a revealed choice. */
export function MarkBadge({ state, className }: { state: MarkState; className?: string }) {
  if (state === "correct") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success", className)}>
        <Check className="size-4" aria-hidden />
        <span aria-hidden>Correct</span>
      </span>
    );
  }
  if (state === "incorrect") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-danger", className)}>
        <X className="size-4" aria-hidden />
        <span aria-hidden>Incorrect</span>
      </span>
    );
  }
  if (state === "missed") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success", className)}>
        <Check className="size-4" aria-hidden />
        <span aria-hidden>Missed</span>
      </span>
    );
  }
  return null;
}

/** Question stem + item-type instruction ("Select all that apply."). */
export function ItemStem({
  id,
  stem,
  instruction,
}: {
  id: string;
  stem: string;
  instruction?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="whitespace-pre-line text-base font-medium leading-relaxed text-foreground">
        {stem}
      </p>
      {instruction && <p className="text-sm font-semibold text-muted">{instruction}</p>}
    </div>
  );
}

/** Score the current response against the revealed key (client-side, for display only). */
export function scoreRevealed(
  question: DeliverableQuestion,
  reveal: ItemReveal,
  response: QuestionResponse,
): ScoreResult {
  const full = { ...question, answer: reveal.answer, rationale: reveal.rationale, references: [] } as Question;
  return scoreResponse(full, response);
}

export type VerdictTone = "success" | "warning" | "danger";

/** Classify a score: full credit, partial credit, or none. */
export function verdictOf(score: ScoreResult): { tone: VerdictTone; title: string } {
  if (score.correct) return { tone: "success", title: "Correct" };
  if (score.partialScore > 0) {
    return {
      tone: "warning",
      title: `Partially correct · ${Math.round(score.partialScore * 100)}% credit`,
    };
  }
  return { tone: "danger", title: "Incorrect" };
}

/**
 * The verdict line on its own (icon + "Correct" / "Partially correct · N% credit" /
 * "Incorrect"), for reuse outside RevealPanel, e.g. in result lists or case-study summaries.
 */
export function ScoreVerdict({
  score,
  id,
  className,
}: {
  score: ScoreResult;
  id?: string;
  className?: string;
}) {
  const { tone, title } = verdictOf(score);
  const Icon = tone === "success" ? CircleCheck : tone === "warning" ? CircleAlert : CircleX;
  return (
    <p
      id={id}
      className={cn(
        "flex items-center gap-2 text-sm font-semibold",
        tone === "success" && "text-success",
        tone === "warning" && "text-warning",
        tone === "danger" && "text-danger",
        className,
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {title}
    </p>
  );
}

/**
 * Verdict banner + rationale shown once the answer is revealed. Items render this
 * themselves when `reveal` is set, so the runner should not add its own result card.
 *
 * Accessibility: the panel mounts together with its content, so a live region would not
 * be announced. Instead it takes focus when it mounts (tabIndex=-1), which makes screen
 * readers read the verdict and rationale. Pass `autoFocus={false}` to opt out (e.g. when
 * rendering many revealed items at once on a review screen).
 */
export function RevealPanel({
  score,
  rationale,
  autoFocus = true,
}: {
  score: ScoreResult;
  rationale: string;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const { tone } = verdictOf(score);

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4 outline-none focus-visible:ring-2 focus-visible:ring-brand",
        tone === "success" && "border-green-200 bg-green-50/60",
        tone === "warning" && "border-amber-200 bg-amber-50/60",
        tone === "danger" && "border-red-200 bg-red-50/60",
      )}
    >
      <ScoreVerdict id={titleId} score={score} />
      {rationale && (
        <div className="flex gap-2 text-sm leading-relaxed text-foreground">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
          <div>
            <h4 className="font-semibold">Rationale</h4>
            <p className="mt-1 whitespace-pre-line text-slate-700">{rationale}</p>
          </div>
        </div>
      )}
    </section>
  );
}
