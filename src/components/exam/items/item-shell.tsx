"use client";

import { Check, CircleAlert, CircleCheck, CircleX, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { scoreResponse } from "@/lib/exam/scoring";
import { cn } from "@/lib/utils";
import type { DeliverableQuestion, Question, QuestionResponse, ScoreResult } from "@/types/exam";
import type { ItemReveal } from "./types";
import { useT } from "@/components/i18n/lang-provider";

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
  idle: "border-border-control bg-surface hover:bg-surface-sunken",
  selected: "border-brand bg-brand-soft ring-1 ring-brand",
  correct: "border-success bg-success-soft ring-1 ring-success",
  incorrect: "border-danger bg-danger-soft ring-1 ring-danger",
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
  const t = useT();
  if (state === "correct") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 text-caption text-success", className)}>
        <Check className="size-4" aria-hidden />
        <span aria-hidden>{t("Correct")}</span>
      </span>
    );
  }
  if (state === "incorrect") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 text-caption text-danger", className)}>
        <X className="size-4" aria-hidden />
        <span aria-hidden>{t("Incorrect")}</span>
      </span>
    );
  }
  if (state === "missed") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1 text-caption text-success", className)}>
        <Check className="size-4" aria-hidden />
        <span aria-hidden>{t("Missed")}</span>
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
      <p id={id} lang="en" className="max-w-[68ch] whitespace-pre-line text-reading text-foreground">
        {stem}
      </p>
      {instruction && <p className="text-small text-muted">{instruction}</p>}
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
      title: "Partly correct",
    };
  }
  return { tone: "danger", title: "Incorrect" };
}

/**
 * The verdict line on its own (icon + "Correct" / "Partly correct" /
 * "Incorrect"), for reuse outside RevealPanel, e.g. in result lists or case-study summaries.
 */
export function ScoreVerdict({
  score,
  id,
  className,
  title: titleOverride,
}: {
  score: ScoreResult;
  id?: string;
  /** Replaces the usual wording. */
  title?: string;
  className?: string;
}) {
  const t = useT();
  const { tone, title } = verdictOf(score);
  const Icon = tone === "success" ? CircleCheck : tone === "warning" ? CircleAlert : CircleX;
  return (
    <p
      id={id}
      className={cn(
        "flex items-center gap-2 text-title-3",
        tone === "success" && "text-success",
        tone === "warning" && "text-warning",
        tone === "danger" && "text-danger",
        className,
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {titleOverride ?? t(title)}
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
  title,
  neutral = false,
  autoFocus = true,
  children,
}: {
  score: ScoreResult;
  rationale: string;
  /** Replaces the usual verdict wording. */
  title?: string;
  /** The app can't tell if this is right, so don't colour it as wrong. */
  neutral?: boolean;
  autoFocus?: boolean;
  /** Shown between the verdict and the explanation. */
  children?: ReactNode;
}) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();
  const tone = neutral ? null : verdictOf(score).tone;

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cn(
        "flex scroll-mt-24 flex-col gap-4 rounded-2xl border p-4 outline-none sm:p-6 focus-visible:ring-2 focus-visible:ring-brand",
        tone === "success" && "border-success/30 bg-success-soft",
        tone === "warning" && "border-warning/30 bg-warning-soft",
        tone === "danger" && "border-danger/30 bg-danger-soft",
        neutral && "border-border bg-surface",
      )}
    >
      {neutral ? (
        <p id={titleId} className="text-title-3 text-foreground">
          {title}
        </p>
      ) : (
        <ScoreVerdict id={titleId} score={score} title={title} />
      )}
      {children}
      {rationale && (
        <div>
          <h2 className="text-small font-medium text-muted">{t("Explanation")}</h2>
          <p lang="en" className="mt-1 max-w-[68ch] whitespace-pre-line text-reading text-foreground">
            {rationale}
          </p>
        </div>
      )}
    </section>
  );
}
