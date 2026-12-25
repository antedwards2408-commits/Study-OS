"use client";

import type { DeliverableQuestion, QuestionAnswer, QuestionResponse } from "@/types/exam";
import { BowtieItem } from "./bowtie";
import { DragDropItem } from "./drag-drop";
import { HighlightItem } from "./highlight";
import { MatrixItem } from "./matrix";
import { McqItem } from "./mcq";
import { SataItem } from "./sata";
import { ShortAnswerItem } from "./short-answer";
import type { AnswerByType, ItemReveal, TypedItemProps } from "./types";
import { useT } from "@/components/i18n/lang-provider";

export { McqItem } from "./mcq";
export { SataItem } from "./sata";
export { MatrixItem } from "./matrix";
export { HighlightItem } from "./highlight";
export { OfficialAnswers, ShortAnswerItem } from "./short-answer";
export { RevealPanel, ScoreVerdict, verdictOf, scoreRevealed } from "./item-shell";
export type { VerdictTone } from "./item-shell";
export type * from "./types";

export type ItemRendererProps = {
  question: DeliverableQuestion;
  value: QuestionResponse | null;
  onChange: (r: QuestionResponse) => void;
  disabled?: boolean;
  reveal?: ItemReveal<QuestionAnswer> | null;
};

/**
 * Renders any deliverable question with the matching item component.
 * A `value` whose `type` does not match the question is treated as no response.
 * The `reveal.answer` must be the key for this question's type.
 */
export function ItemRenderer({ question, value, onChange, disabled, reveal }: ItemRendererProps) {
  const t = useT();
  // Narrow the loosely-typed value/reveal to the question's type.
  function props<T extends DeliverableQuestion["type"]>(q: Extract<DeliverableQuestion, { type: T }>) {
    return {
      question: q,
      value: value && value.type === q.type ? value : null,
      onChange,
      disabled,
      reveal: (reveal ?? null) as ItemReveal<AnswerByType[T]> | null,
    } as unknown as TypedItemProps<T>;
  }

  switch (question.type) {
    case "mcq":
      return <McqItem {...props<"mcq">(question)} />;
    case "sata":
      return <SataItem {...props<"sata">(question)} />;
    case "matrix":
      return <MatrixItem {...props<"matrix">(question)} />;
    case "highlight":
      return <HighlightItem {...props<"highlight">(question)} />;
    case "bowtie":
      return <BowtieItem {...props<"bowtie">(question)} />;
    case "drag_drop":
      return <DragDropItem {...props<"drag_drop">(question)} />;
    case "short_answer":
      return <ShortAnswerItem {...props<"short_answer">(question)} />;
    default: {
      const unknown: never = question;
      return (
        <p className="text-small text-danger">
          {t("Unsupported question type: {value}", { value: (unknown as { type?: string }).type ?? t("unknown") })}
        </p>
      );
    }
  }
}
