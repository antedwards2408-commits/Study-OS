import type {
  BowtieAnswer,
  DeliverableQuestion,
  DragDropAnswer,
  HighlightAnswer,
  MatrixAnswer,
  McqAnswer,
  QuestionAnswer,
  QuestionResponse,
  QuestionType,
  ResponseOf,
  ShortAnswerAnswer,
  SataAnswer,
} from "@/types/exam";

/** The answer-stripped question shape the browser receives, narrowed by type. */
export type DeliverableOf<T extends QuestionType> = Extract<DeliverableQuestion, { type: T }>;

/** Answer-key shape per question type. */
export type AnswerByType = {
  mcq: McqAnswer;
  sata: SataAnswer;
  matrix: MatrixAnswer;
  bowtie: BowtieAnswer;
  drag_drop: DragDropAnswer;
  highlight: HighlightAnswer;
  short_answer: ShortAnswerAnswer;
};

/** Answer key + rationale, shown after the learner submits. */
export type ItemReveal<A extends QuestionAnswer = QuestionAnswer> = {
  answer: A;
  rationale: string;
  /** short_answer only: the learner counted their own wording as correct. */
  accepted?: boolean;
  /** short_answer only: lets the learner do that. Left out where it can't be saved. */
  onAccept?: () => Promise<void>;
};

/**
 * Shared props for every exam item component.
 *
 * - `question`: the deliverable (no answer / rationale / references) question.
 * - `value`: the learner's current response, or `null` before any interaction.
 * - `onChange`: called with the full next response object.
 * - `disabled`: lock inputs (e.g. while submitting). Inputs are also locked while `reveal` is set.
 * - `reveal`: when set, show correct / incorrect state and the rationale.
 */
export type ItemProps<Q extends DeliverableQuestion, R extends QuestionResponse> = {
  question: Q;
  value: R | null;
  onChange: (r: R) => void;
  disabled?: boolean;
  reveal?: ItemReveal<AnswerByType[Q["type"]]> | null;
};

/** ItemProps narrowed by question type: TypedItemProps<"sata">. */
export type TypedItemProps<T extends QuestionType> = ItemProps<DeliverableOf<T>, ResponseOf<T>>;

export type McqItemProps = TypedItemProps<"mcq">;
export type SataItemProps = TypedItemProps<"sata">;
export type MatrixItemProps = TypedItemProps<"matrix">;
export type BowtieItemProps = TypedItemProps<"bowtie">;
export type DragDropItemProps = TypedItemProps<"drag_drop">;
export type HighlightItemProps = TypedItemProps<"highlight">;
export type ShortAnswerItemProps = TypedItemProps<"short_answer">;
