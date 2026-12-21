"use client";

import { Check, CircleAlert, CircleCheck, CircleX, Lightbulb, X } from "lucide-react";
import type { ReactNode } from "react";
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

/** Verdict banner + rationale shown once the answer is revealed. */
export function RevealPanel({ score, rationale }: { score: ScoreResult; rationale: string }) {
  const partial = !score.correct && score.partialScore > 0;
  const tone = score.correct ? "success" : partial ? "warning" : "danger";
  const Icon = score.correct ? CircleCheck : partial ? CircleAlert : CircleX;
  const title = score.correct
    ? "Correct"
    : partial
      ? `Partially correct · ${Math.round(score.partialScore * 100)}% credit`
      : "Incorrect";

  return (
    <section
      aria-live="polite"
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4",
        tone === "success" && "border-green-200 bg-green-50/60",
        tone === "warning" && "border-amber-200 bg-amber-50/60",
        tone === "danger" && "border-red-200 bg-red-50/60",
      )}
    >
      <p
        className={cn(
          "flex items-center gap-2 text-sm font-semibold",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "danger" && "text-danger",
        )}
      >
        <Icon className="size-5" aria-hidden />
        {title}
      </p>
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
