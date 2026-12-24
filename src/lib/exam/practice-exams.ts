import "server-only";

import { z } from "zod";
import { getAccess } from "@/lib/billing/access";
import type { DeliverableQuestion, Question, QuestionResponse } from "@/types/exam";
import type { CivicsTest } from "./civics";
import { EXAM_FORMATS, examSets, rulesFor, type ExamFormat } from "./exam-sets";
import { getActiveTest } from "./queries";
import { safeParseQuestion, toDeliverable } from "./schemas";
import { scoreResponse } from "./scoring";
import {
  ApiError,
  finishSession,
  insertSession,
  loadPool,
  loadSession,
  refreshMastery,
  scheduleReview,
  type AuthedContext,
  type PracticeExamState,
} from "./session-service";

// Practice exams: fixed, numbered sets of official questions with the real test's length and
// pass mark. The learner moves freely between questions, marks some for review and submits
// everything at once; only then are answers scored. exam-sets.ts decides which questions are in
// which exam.

export const createPracticeExamSchema = z.object({
  format: z.enum(EXAM_FORMATS),
  number: z.number().int().positive().max(100),
});

const DAY_MS = 24 * 60 * 60 * 1000;

/** Only what changed since the last save, so an old tab can't undo answers given elsewhere. */
export const changesSchema = z.object({
  answers: z.record(z.guid(), z.array(z.string().max(500)).max(5)),
  marks: z.record(z.guid(), z.boolean()),
  elapsedMs: z.number().nonnegative().transform((ms) => Math.min(Math.round(ms), DAY_MS)),
});

export type DraftChanges = z.input<typeof changesSchema>;
type Draft = Pick<PracticeExamState, "draft" | "marked" | "elapsedMs">;

// ============================================================================
// Create
// ============================================================================

export async function createPracticeExam(
  ctx: AuthedContext,
  { format, number }: z.infer<typeof createPracticeExamSchema>,
): Promise<{ sessionId: string }> {
  const [test, access] = await Promise.all([
    getActiveTest(ctx.supabase, ctx.user.id),
    getAccess(ctx.supabase, ctx.user.id),
  ]);

  // One open copy of each exam: starting it again picks it up where it was left.
  const { data: open, error } = await ctx.supabase
    .from("exam_sessions")
    .select("id")
    .eq("user_id", ctx.user.id)
    .eq("exam_id", test.examId)
    .eq("mode", "simulation")
    .is("finished_at", null)
    .eq("result->exam->>format", format)
    .eq("result->exam->>number", String(number))
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`createPracticeExam: ${error.message}`);
  if (open) return { sessionId: open.id };

  const { asked } = rulesFor(test, format);
  if (!access.isPaid && access.freeLimit - access.questionsUsedThisMonth < asked) {
    throw new ApiError(
      402,
      asked > access.freeLimit
        ? `This exam has ${asked} questions, more than the free plan. It comes with full access.`
        : "You don't have enough free questions left this month for this exam.",
    );
  }
  const planned = examSets(await loadPool(ctx.supabase, test), test, format)[number - 1];
  if (!planned) throw new ApiError(404, "That practice exam doesn't exist");
  return insertSession(ctx, test, "simulation", planned, {
    exam: { format, number, draft: {}, marked: [], elapsedMs: 0, rev: 0 },
  });
}

// ============================================================================
// Take
// ============================================================================

export type OpenPracticeExam = {
  sessionId: string;
  title: string;
  need: number;
  questions: DeliverableQuestion[];
} & Draft;

export const examTitle = (format: ExamFormat, number: number): string =>
  format === "senior" ? `65/20 practice exam ${number}` : `Practice exam ${number}`;

async function loadOpenExam(ctx: AuthedContext, sessionId: string) {
  const { row, state } = await loadSession(ctx, sessionId);
  if (row.mode !== "simulation" || !state.exam || !state.planned) {
    throw new ApiError(409, "This is not a practice exam");
  }
  return { row, state, exam: state.exam, planned: state.planned };
}

/** Live questions by id. Includes the answers: keep the result on the server until they may be seen. */
export async function loadQuestions(ctx: AuthedContext, ids: string[]): Promise<Map<string, Question>> {
  const { data, error } = await ctx.trusted.from("questions").select("*").eq("status", "live").in("id", ids);
  if (error) throw new Error(`loadQuestions: ${error.message}`);
  const questions = new Map<string, Question>();
  for (const row of data ?? []) {
    const parsed = safeParseQuestion(row);
    if (parsed.ok) questions.set(row.id, parsed.question);
    else console.error(`[exam] skipping invalid question ${row.id}: ${parsed.error}`);
  }
  return questions;
}

/** An unfinished exam with the learner's answers so far, without the official ones. */
export async function getOpenPracticeExam(
  ctx: AuthedContext,
  test: CivicsTest,
  sessionId: string,
): Promise<OpenPracticeExam> {
  const { exam, planned } = await loadOpenExam(ctx, sessionId);
  const questions = await loadQuestions(ctx, planned);
  return {
    sessionId,
    title: examTitle(exam.format, exam.number),
    need: rulesFor(test, exam.format).need,
    questions: planned.flatMap((id) => {
      const q = questions.get(id);
      return q ? [toDeliverable(q)] : [];
    }),
    draft: exam.draft,
    marked: exam.marked,
    elapsedMs: exam.elapsedMs,
  };
}

/** The answers so far as they are stored now: a page kept by the browser can be older. */
export async function getDraft(ctx: AuthedContext, sessionId: string): Promise<Draft & { finished: boolean }> {
  const { row, exam } = await loadOpenExam(ctx, sessionId);
  return { finished: row.finished_at !== null, draft: exam.draft, marked: exam.marked, elapsedMs: exam.elapsedMs };
}

const SAVE_TRIES = 6;

/** Adds the changes to the stored answers and returns all of them. */
export async function saveDraft(
  ctx: AuthedContext,
  sessionId: string,
  changes: z.output<typeof changesSchema>,
): Promise<PracticeExamState["draft"]> {
  for (let tries = 0; tries < SAVE_TRIES; tries++) {
    const { row, state, exam, planned } = await loadOpenExam(ctx, sessionId);
    if (row.finished_at) throw new ApiError(409, "This exam is already submitted");
    const draft = { ...exam.draft };
    const marked = new Set(exam.marked);
    for (const id of planned) {
      if (changes.answers[id]) draft[id] = changes.answers[id];
      if (changes.marks[id] !== undefined) marked[changes.marks[id] ? "add" : "delete"](id);
    }
    const next: PracticeExamState = {
      ...exam,
      draft,
      marked: [...marked],
      elapsedMs: Math.max(exam.elapsedMs, changes.elapsedMs),
      rev: exam.rev + 1,
    };
    const { data, error } = await ctx.trusted
      .from("exam_sessions")
      .update({ result: { ...state, exam: next } })
      .eq("id", sessionId)
      .eq("user_id", ctx.user.id)
      .eq("result->exam->>rev", String(exam.rev))
      .is("finished_at", null)
      .select("id");
    if (error) throw new Error(`saveDraft: ${error.message}`);
    if (data.length > 0) return draft;
    // Another save got in between: read again and add the changes to that.
  }
  throw new ApiError(503, "Your answers couldn't be saved. Try again.");
}

// ============================================================================
// Submit
// ============================================================================

async function sessionAttempts(ctx: AuthedContext, sessionId: string) {
  const { data, error } = await ctx.supabase
    .from("attempts")
    .select("question_id, correct")
    .eq("user_id", ctx.user.id)
    .eq("session_id", sessionId);
  if (error) throw new Error(`submitPracticeExam read: ${error.message}`);
  return data;
}

/**
 * Scores the whole exam. The answers go in as one insert, so either all are recorded or none,
 * and everything after that can safely run twice: a retry after a dropped connection finishes
 * the job instead of scoring again.
 */
export async function submitPracticeExam(
  ctx: AuthedContext,
  sessionId: string,
  changes: z.output<typeof changesSchema>,
): Promise<void> {
  const { row, planned } = await loadOpenExam(ctx, sessionId);
  if (row.finished_at) return;
  const draft = await saveDraft(ctx, sessionId, changes).catch((err) => {
    if (err instanceof ApiError && err.status === 409) return null; // a second submit was faster
    throw err;
  });
  if (!draft) return;

  const questions = await loadQuestions(ctx, planned);
  const attempts = planned.flatMap((id) => {
    const question = questions.get(id);
    if (!question) return [];
    const response: QuestionResponse = { type: "short_answer", answers: draft[id] ?? [] };
    const score = scoreResponse(question, response);
    return [
      {
        user_id: ctx.user.id,
        question_id: id,
        session_id: sessionId,
        response,
        correct: score.correct,
        partial_score: score.partialScore,
      },
    ];
  });
  if (attempts.length === 0) throw new ApiError(422, "This exam's questions are no longer available");

  // Read what is stored rather than trusting this request: after a retry, or with two submits at
  // once, the answers may already be in, and then the free limit must not stop the rest.
  let stored = await sessionAttempts(ctx, sessionId);
  if (stored.length === 0) {
    const { error } = await ctx.trusted.from("attempts").insert(attempts);
    stored = await sessionAttempts(ctx, sessionId);
    if (error && stored.length === 0) {
      if (error.message.includes("free_limit_reached")) {
        throw new ApiError(402, "You don't have enough free questions left this month to submit this exam.");
      }
      throw new Error(`submitPracticeExam: ${error.message}`);
    }
  }
  await scheduleReview(ctx, stored.filter((a) => !a.correct).map((a) => a.question_id));
  await refreshMastery(
    ctx,
    stored.flatMap((a) => questions.get(a.question_id)?.category_id ?? []),
  );
  await finishSession(ctx, sessionId);
}

// ============================================================================
// Overview
// ============================================================================

export type PracticeExamStatus = {
  number: number;
  questions: number;
  openSessionId: string | null;
  /** Latest finished try. */
  last: { sessionId: string; correct: number; total: number; passed: boolean } | null;
};

export type TopicScore = { topicId: string; correct: number; total: number };

const resultSchema = z.object({
  exam: z.object({ format: z.enum(EXAM_FORMATS), number: z.number() }),
  final: z
    .object({
      passed: z.boolean().nullable(),
      byCategory: z.array(z.object({ categoryId: z.string(), correct: z.number(), total: z.number() })),
    })
    .optional(),
});

/** Every practice exam with the learner's last result, and their results per topic added up. */
export async function getPracticeExams(
  supabase: AuthedContext["supabase"],
  userId: string,
  test: CivicsTest,
): Promise<{ exams: Record<ExamFormat, PracticeExamStatus[]>; topics: TopicScore[]; taken: number }> {
  const [pool, { data, error }] = await Promise.all([
    loadPool(supabase, test),
    supabase
      .from("exam_sessions")
      .select("id, finished_at, result")
      .eq("user_id", userId)
      .eq("exam_id", test.examId)
      .eq("mode", "simulation")
      .order("started_at", { ascending: false })
      .limit(200),
  ]);
  if (error) throw new Error(`getPracticeExams: ${error.message}`);

  const open = new Map<string, string>();
  const last = new Map<string, NonNullable<PracticeExamStatus["last"]>>();
  const topics = new Map(test.topics.map((t) => [t.id, { topicId: t.id, correct: 0, total: 0 }]));
  for (const row of data ?? []) {
    const parsed = resultSchema.safeParse(row.result);
    if (!parsed.success) continue;
    const { exam, final } = parsed.data;
    const key = `${exam.format}:${exam.number}`;
    if (!row.finished_at) {
      if (!open.has(key)) open.set(key, row.id);
      continue;
    }
    // Newest first: only the latest try of each exam counts.
    if (!final || last.has(key)) continue;
    let correct = 0;
    let total = 0;
    for (const c of final.byCategory) {
      correct += c.correct;
      total += c.total;
      const topic = topics.get(c.categoryId);
      if (topic) {
        topic.correct += c.correct;
        topic.total += c.total;
      }
    }
    last.set(key, { sessionId: row.id, correct, total, passed: final.passed === true });
  }

  const statuses = (format: ExamFormat) =>
    examSets(pool, test, format).map((set, i) => {
      const key = `${format}:${i + 1}`;
      return {
        number: i + 1,
        questions: set.length,
        openSessionId: open.get(key) ?? null,
        last: last.get(key) ?? null,
      };
    });
  return {
    exams: { standard: statuses("standard"), senior: statuses("senior") },
    topics: [...topics.values()],
    taken: last.size,
  };
}
