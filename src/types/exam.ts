// Hand-written types mirroring supabase/migrations/0003_exam_prep.sql.
// Contract for other teams: docs/exam-prep-contract.md. Keep all three in sync.

// ============================================================================
// Enums
// ============================================================================
export type QuestionType = "mcq" | "sata" | "matrix" | "bowtie" | "drag_drop" | "highlight" | "short_answer";

/** Which bank questions a practice set draws from, by the learner's latest answer. */
export type BankFilter = "all" | "new" | "missed";
export type QuestionStatus = "draft" | "review" | "live" | "retired";
export type ExamSessionMode = "diagnostic" | "daily" | "simulation" | "practice";
export type ReviewDecision = "approve" | "request_changes" | "reject";
export type ReportStatus = "open" | "resolved" | "dismissed";
export type ReviewCardState = "new" | "learning" | "review" | "relearning";
export type PlanTier = "free" | "pass_30" | "pass_90" | "pass_180";
export type EntitlementSource = "consumer" | "agency" | "promo";
export type OrgRole = "owner" | "admin" | "member";
export type StaffRole = "reviewer" | "editor" | "admin";

export const QUESTION_TYPES: readonly QuestionType[] = [
  "mcq",
  "sata",
  "matrix",
  "bowtie",
  "drag_drop",
  "highlight",
  "short_answer",
];

// ============================================================================
// Question payloads (questions.options / questions.answer / attempts.response)
// All ids are short strings unique within the question (e.g. "a", "r1", "t2").
// ============================================================================

/** A selectable thing with a stable id: answer choice, matrix row/column, token. */
export type Choice = { id: string; text: string };

// ---- mcq: single best answer ---------------------------------------------
export type McqOptions = { choices: Choice[] };
export type McqAnswer = { correct: string };
export type McqResponse = { type: "mcq"; selected: string | null };

// ---- sata: select all that apply ------------------------------------------
export type SataOptions = { choices: Choice[] };
export type SataAnswer = { correct: string[] };
export type SataResponse = { type: "sata"; selected: string[] };

// ---- matrix: grid of rows x columns ---------------------------------------
/** multiple=false -> exactly one column per row (radio). true -> any number (checkbox). */
export type MatrixOptions = { rows: Choice[]; columns: Choice[]; multiple: boolean };
/** rowId -> correct columnIds (length 1 when multiple=false). Every row is keyed. */
export type MatrixAnswer = { correct: Record<string, string[]> };
export type MatrixResponse = { type: "matrix"; selections: Record<string, string[]> };

// ---- bowtie: 1 condition, N actions, M parameters -------------------------
export type BowtieOptions = {
  conditions: Choice[];
  actions: Choice[];
  parameters: Choice[];
  /** How many actions the learner must pick (NCLEX uses 2). */
  actionCount: number;
  /** How many parameters the learner must pick (NCLEX uses 2). */
  parameterCount: number;
};
export type BowtieAnswer = { condition: string; actions: string[]; parameters: string[] };
export type BowtieResponse = {
  type: "bowtie";
  condition: string | null;
  actions: string[];
  parameters: string[];
};

// ---- drag_drop: place tokens into targets (ordering or cloze) -------------
export type DragDropTarget = { id: string; label: string };
export type DragDropOptions = {
  /** "order": targets are positions 1..n. "cloze": targets are blanks in `template`. */
  mode: "order" | "cloze";
  tokens: Choice[];
  targets: DragDropTarget[];
  /** cloze only: sentence containing `[[targetId]]` placeholders. */
  template?: string;
};
/** targetId -> tokenId. Every target is keyed. */
export type DragDropAnswer = { placements: Record<string, string> };
export type DragDropResponse = { type: "drag_drop"; placements: Record<string, string | null> };

// ---- highlight: select spans of a passage ---------------------------------
/** Render segments in order, concatenated. Only selectable segments are clickable. */
export type HighlightSegment = { id: string; text: string; selectable: boolean };
export type HighlightOptions = { passage: HighlightSegment[] };
export type HighlightAnswer = { correct: string[] };
export type HighlightResponse = { type: "highlight"; selected: string[] };

// ---- short_answer: said or typed, checked against the official answers -------
/** How many different answers the question asks for ("Name two..."). */
export type ShortAnswerOptions = { need: number };
export type ShortAnswerAnswer = {
  /** Every answer on the official list. Empty when it depends on where the learner lives. */
  accepted: string[];
  /** Official instruction that goes with the answers, e.g. where to check a name. */
  note?: string;
};
export type ShortAnswerResponse = { type: "short_answer"; answers: string[] };

export type QuestionOptions =
  | McqOptions
  | SataOptions
  | MatrixOptions
  | BowtieOptions
  | DragDropOptions
  | HighlightOptions
  | ShortAnswerOptions;
export type QuestionAnswer =
  | McqAnswer
  | SataAnswer
  | MatrixAnswer
  | BowtieAnswer
  | DragDropAnswer
  | HighlightAnswer
  | ShortAnswerAnswer;
export type QuestionResponse =
  | McqResponse
  | SataResponse
  | MatrixResponse
  | BowtieResponse
  | DragDropResponse
  | HighlightResponse
  | ShortAnswerResponse;

export type QuestionReference = { title: string; url?: string };

/** case_studies.scenario */
export type CaseScenarioTab = { id: string; title: string; body: string };
export type CaseScenario = { intro: string; tabs: CaseScenarioTab[] };

// ============================================================================
// Row types (one per table)
// ============================================================================
export type ExamRow = {
  id: string;
  slug: string;
  name: string;
  passing_ability: number;
  min_items: number;
  max_items: number;
  created_at: string;
};

export type ExamCategoryRow = {
  id: string;
  exam_id: string;
  slug: string;
  name: string;
  weight: number;
  sort_order: number;
};

export type CaseStudyRow = {
  id: string;
  exam_id: string;
  title: string;
  scenario: CaseScenario;
  created_at: string;
  updated_at: string;
};

/** Raw DB row. Use parseQuestion() (src/lib/exam/schemas.ts) to get the typed `Question` union. */
export type QuestionRow = {
  id: string;
  exam_id: string;
  category_id: string;
  case_study_id: string | null;
  case_position: number | null;
  type: QuestionType;
  stem: string;
  options: QuestionOptions;
  answer: QuestionAnswer;
  rationale: string;
  references: QuestionReference[];
  difficulty: number;
  discrimination: number;
  status: QuestionStatus;
  version: number;
  created_at: string;
  updated_at: string;
};

export type QuestionReviewRow = {
  id: string;
  question_id: string;
  reviewer_id: string;
  question_version: number;
  decision: ReviewDecision;
  notes: string | null;
  created_at: string;
};

export type QuestionReportRow = {
  id: string;
  user_id: string;
  question_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  created_at: string;
  resolved_at: string | null;
};

export type ExamSessionRow = {
  id: string;
  user_id: string;
  exam_id: string;
  mode: ExamSessionMode;
  started_at: string;
  finished_at: string | null;
  score: number | null;
  ability_estimate: number | null;
  result: Record<string, unknown>;
};

export type AttemptRow = {
  id: string;
  user_id: string;
  question_id: string;
  session_id: string | null;
  response: QuestionResponse;
  correct: boolean;
  partial_score: number;
  time_ms: number | null;
  created_at: string;
};

export type CategoryMasteryRow = {
  user_id: string;
  category_id: string;
  ability: number;
  uncertainty: number;
  attempts_count: number;
  updated_at: string;
};

export type ReviewQueueRow = {
  user_id: string;
  question_id: string;
  due_at: string;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  state: ReviewCardState;
  last_review_at: string | null;
};

export type ReadinessSnapshotRow = {
  id: string;
  user_id: string;
  exam_id: string;
  probability: number;
  low: number;
  high: number;
  created_at: string;
};

export type ExamProfileRow = {
  user_id: string;
  exam_id: string;
  /** ISO date "YYYY-MM-DD" */
  exam_date: string | null;
  minutes_per_day: number | null;
  country_code: string | null;
  /** IANA time zone name, e.g. "Asia/Manila"; null = unknown (treat as UTC). Added in 0004. */
  time_zone: string | null;
  created_at: string;
  updated_at: string;
};

export type ExamResultRow = {
  id: string;
  user_id: string;
  exam_id: string | null;
  exam_date: string;
  passed: boolean;
  attempt_number: number;
  created_at: string;
};

export type EntitlementRow = {
  id: string;
  user_id: string;
  plan: PlanTier;
  starts_at: string;
  ends_at: string | null;
  source: EntitlementSource;
  external_ref: string | null;
  org_id: string | null;
  created_at: string;
};

export type OrganizationRow = {
  id: string;
  name: string;
  slug: string;
  seats: number;
  /** The rest: migration 0012. */
  join_code: string | null;
  external_ref: string | null;
  closed_at: string | null;
  created_at: string;
};

export type OrgMemberRow = {
  org_id: string;
  user_id: string;
  role: OrgRole;
  created_at: string;
};

export type StaffRoleRow = {
  user_id: string;
  role: StaffRole;
  created_at: string;
};

export type WaitlistRow = {
  id: string;
  email: string;
  country_code: string | null;
  exam_date: string | null;
  source: string | null;
  created_at: string;
};

// ============================================================================
// Typed question union (what app code should work with)
// ============================================================================
type QuestionBase = Omit<QuestionRow, "type" | "options" | "answer">;

export type McqQuestion = QuestionBase & { type: "mcq"; options: McqOptions; answer: McqAnswer };
export type SataQuestion = QuestionBase & { type: "sata"; options: SataOptions; answer: SataAnswer };
export type MatrixQuestion = QuestionBase & {
  type: "matrix";
  options: MatrixOptions;
  answer: MatrixAnswer;
};
export type BowtieQuestion = QuestionBase & {
  type: "bowtie";
  options: BowtieOptions;
  answer: BowtieAnswer;
};
export type DragDropQuestion = QuestionBase & {
  type: "drag_drop";
  options: DragDropOptions;
  answer: DragDropAnswer;
};
export type HighlightQuestion = QuestionBase & {
  type: "highlight";
  options: HighlightOptions;
  answer: HighlightAnswer;
};

export type ShortAnswerQuestion = QuestionBase & {
  type: "short_answer";
  options: ShortAnswerOptions;
  answer: ShortAnswerAnswer;
};

export type Question =
  | McqQuestion
  | SataQuestion
  | MatrixQuestion
  | BowtieQuestion
  | DragDropQuestion
  | HighlightQuestion
  | ShortAnswerQuestion;

/** Narrow a Question by its type: QuestionOf<"sata"> === SataQuestion. */
export type QuestionOf<T extends QuestionType> = Extract<Question, { type: T }>;
/** Narrow a response by type: ResponseOf<"sata"> === SataResponse. */
export type ResponseOf<T extends QuestionType> = Extract<QuestionResponse, { type: T }>;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** A question safe to send to the browser before it is answered (no key, no rationale). */
export type DeliverableQuestion = DistributiveOmit<Question, "answer" | "rationale" | "references">;

export type ScoreResult = {
  /** true only when partialScore === 1 (full credit). */
  correct: boolean;
  /** 0..1, fraction of available points earned. */
  partialScore: number;
};
