import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import type {
  CaseScenario,
  DeliverableQuestion,
  ExamCategoryRow,
  ExamRow,
  ExamSessionMode,
  ExamSessionRow,
  QuestionAnswer,
} from "@/types/exam";
import {
  buildDiagnosticBlueprint,
  estimateAbility,
  initialAbility,
  passProbability,
  selectNextItem,
  shouldStop,
  updateAbility,
} from "@/lib/exam/engine";
import {
  getCaseStudy,
  getCategoryMastery,
  getExamBySlug,
  getExamCategories,
  getLiveQuestion,
  recordAttempt,
  upsertCategoryMastery,
} from "./queries";
import { parseResponse, toDeliverable } from "./schemas";

// Exam-session service behind the /api/exam/sessions route handlers.
//
// Session state lives in exam_sessions.result (jsonb) with this shape (SessionState):
//   { v: 1, categoryId, planned, minItems, maxItems, currentItemId, ability, answered, final? }
//   - planned:  fixed item ids (diagnostic / practice / daily); null for simulation (CAT)
//   - answered: one entry per scored item, in order ({ q: questionId, c: categoryId, s: partialScore })
//   - ability:  running AbilityState ({ theta, se, n }); mirrored to exam_sessions.ability_estimate
//   - final:    the finish payload, written once by finishSession (makes finish idempotent)
// Answer keys never leave this module before the item is answered: /next sends toDeliverable().

type Client = SupabaseClient<Database>;
type Ability = { theta: number; se: number; n: number };
type PoolItem = {
  id: string;
  categoryId: string;
  difficulty: number;
  discrimination: number;
  caseStudyId: string | null;
  casePosition: number | null;
};

export const SESSION_MODES = ["diagnostic", "simulation", "practice", "daily"] as const;

const DIAGNOSTIC_ITEMS = 40;
const PRACTICE_ITEMS = 10;
const DAILY_ITEMS = 20;
const POOL_LIMIT = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

// ============================================================================
// HTTP plumbing shared by the route handlers
// ============================================================================

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export type AuthedContext = { supabase: Client; user: User };

/** Runs a handler with an authenticated client; maps ApiError / unexpected errors to `{ error }` JSON. */
export async function withAuth(
  fn: (ctx: AuthedContext) => Promise<NextResponse>,
): Promise<NextResponse> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new ApiError(401, "Not signed in");
    return await fn({ supabase, user });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[exam] session API error", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** Parses a JSON request body with a zod schema; 400 on malformed JSON or validation failure. */
export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new ApiError(400, `Invalid request body: ${where}${issue?.message ?? "invalid"}`);
  }
  return parsed.data;
}

// ============================================================================
// Request schemas
// ============================================================================

export const createSessionSchema = z.object({
  mode: z.enum(SESSION_MODES),
  categoryId: z.guid().optional(),
});

export const answerSchema = z.object({
  questionId: z.guid(),
  response: z.unknown(),
  timeMs: z.number().finite().nonnegative().max(24 * 60 * 60 * 1000).nullable().optional(),
});

// ============================================================================
// Session state
// ============================================================================

const abilitySchema = z.object({ theta: z.number(), se: z.number(), n: z.number() });

const stateSchema = z.object({
  v: z.literal(1),
  categoryId: z.string().nullable(),
  planned: z.array(z.string()).nullable(),
  minItems: z.number(),
  maxItems: z.number(),
  currentItemId: z.string().nullable(),
  ability: abilitySchema,
  answered: z.array(z.object({ q: z.string(), c: z.string(), s: z.number() })),
  final: z.record(z.string(), z.unknown()).optional(),
});

type SessionState = z.infer<typeof stateSchema>;

type LoadedSession = { row: ExamSessionRow; state: SessionState };

const sessionIdSchema = z.guid();

async function loadSession(ctx: AuthedContext, sessionId: string): Promise<LoadedSession> {
  if (!sessionIdSchema.safeParse(sessionId).success) throw new ApiError(404, "Session not found");
  const { data, error } = await ctx.supabase
    .from("exam_sessions")
    .select("*")
    .eq("id", sessionId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();
  if (error) throw new Error(`loadSession: ${error.message}`);
  if (!data) throw new ApiError(404, "Session not found");
  const parsed = stateSchema.safeParse(data.result);
  if (!parsed.success) throw new ApiError(409, "Session state is unreadable");
  return { row: data, state: parsed.data };
}

async function saveState(
  ctx: AuthedContext,
  sessionId: string,
  state: SessionState,
  extra: Partial<Pick<ExamSessionRow, "ability_estimate">> = {},
): Promise<void> {
  const { error } = await ctx.supabase
    .from("exam_sessions")
    .update({ result: state, ...extra })
    .eq("id", sessionId)
    .eq("user_id", ctx.user.id);
  if (error) throw new Error(`saveState: ${error.message}`);
}

function progressOf(state: SessionState) {
  return { answered: state.answered.length, max: state.planned?.length ?? state.maxItems };
}

// ============================================================================
// Data loading
// ============================================================================

async function getExamById(supabase: Client, examId: string): Promise<ExamRow> {
  const { data, error } = await supabase.from("exams").select("*").eq("id", examId).maybeSingle();
  if (error) throw new Error(`getExamById: ${error.message}`);
  if (!data) throw new ApiError(404, "Exam not found");
  return data;
}

/** Item metadata (no keys) for every live question of the exam. */
async function loadPool(supabase: Client, examId: string): Promise<PoolItem[]> {
  const { data, error } = await supabase
    .from("questions")
    .select("id, category_id, difficulty, discrimination, case_study_id, case_position")
    .eq("exam_id", examId)
    .eq("status", "live")
    .limit(POOL_LIMIT);
  if (error) throw new Error(`loadPool: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    difficulty: Number(r.difficulty),
    discrimination: Number(r.discrimination),
    caseStudyId: r.case_study_id,
    casePosition: r.case_position,
  }));
}

async function loadAttemptedIds(ctx: AuthedContext): Promise<Set<string>> {
  const { data, error } = await ctx.supabase
    .from("attempts")
    .select("question_id")
    .eq("user_id", ctx.user.id)
    .order("created_at", { ascending: false })
    .limit(POOL_LIMIT);
  if (error) throw new Error(`loadAttemptedIds: ${error.message}`);
  return new Set((data ?? []).map((r) => r.question_id));
}

function categoryWeights(categories: ExamCategoryRow[]): Record<string, number> {
  return Object.fromEntries(categories.map((c) => [c.id, Number(c.weight)]));
}

// ============================================================================
// Case-study handling
// ============================================================================

/** Case items in case_position order, keyed by case study id. */
function caseGroups(pool: PoolItem[]): Map<string, PoolItem[]> {
  const groups = new Map<string, PoolItem[]>();
  for (const item of pool) {
    if (!item.caseStudyId) continue;
    const list = groups.get(item.caseStudyId) ?? [];
    list.push(item);
    groups.set(item.caseStudyId, list);
  }
  for (const list of groups.values()) {
    list.sort((a, b) => (a.casePosition ?? 0) - (b.casePosition ?? 0));
  }
  return groups;
}

/** Standalone items plus one entry item (lowest case_position) per case study. */
function selectablePool(pool: PoolItem[], groups: Map<string, PoolItem[]>): PoolItem[] {
  return pool.filter((item) => !item.caseStudyId || groups.get(item.caseStudyId)?.[0]?.id === item.id);
}

/**
 * Replaces each case entry item with its whole case (in order), then trims trailing
 * standalone items so the plan does not exceed `total` (cases are never split).
 */
function expandCases(ids: string[], pool: PoolItem[], groups: Map<string, PoolItem[]>, total: number) {
  const byId = new Map(pool.map((p) => [p.id, p]));
  const out: string[] = [];
  for (const id of ids) {
    const caseId = byId.get(id)?.caseStudyId;
    if (caseId) out.push(...(groups.get(caseId) ?? []).map((p) => p.id));
    else out.push(id);
  }
  const unique = [...new Set(out)];
  for (let i = unique.length - 1; i >= 0 && unique.length > total; i--) {
    if (!byId.get(unique[i])?.caseStudyId) unique.splice(i, 1);
  }
  return unique;
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Prefer items the learner has not attempted before, falling back to the full pool. */
function preferUnseen(pool: PoolItem[], seen: Set<string>, needed: number): PoolItem[] {
  const unseen = pool.filter((p) => !seen.has(p.id));
  return unseen.length >= needed ? unseen : pool;
}

// ============================================================================
// Create
// ============================================================================

export async function createSession(
  ctx: AuthedContext,
  input: z.infer<typeof createSessionSchema>,
): Promise<{ sessionId: string }> {
  const exam = await getExamBySlug(ctx.supabase);
  if (!exam) throw new ApiError(500, "Exam is not configured");
  const [categories, pool] = await Promise.all([
    getExamCategories(ctx.supabase, exam.id),
    loadPool(ctx.supabase, exam.id),
  ]);

  if (input.categoryId && input.mode !== "practice") {
    throw new ApiError(400, "categoryId is only supported for practice sessions");
  }
  if (input.categoryId && !categories.some((c) => c.id === input.categoryId)) {
    throw new ApiError(400, "Unknown categoryId");
  }

  const groups = caseGroups(pool);
  const weights = categoryWeights(categories);
  let planned: string[] | null = null;

  if (input.mode === "diagnostic") {
    const ids = buildDiagnosticBlueprint({
      pool: shuffle(selectablePool(pool, groups)),
      categoryWeights: weights,
      total: DIAGNOSTIC_ITEMS,
    });
    planned = expandCases(ids, pool, groups, DIAGNOSTIC_ITEMS);
  } else if (input.mode === "practice") {
    const seen = await loadAttemptedIds(ctx);
    const scoped = input.categoryId ? pool.filter((p) => p.categoryId === input.categoryId) : pool;
    const candidates = shuffle(preferUnseen(selectablePool(scoped, caseGroups(scoped)), seen, PRACTICE_ITEMS));
    const ids = input.categoryId
      ? candidates.slice(0, PRACTICE_ITEMS).map((p) => p.id)
      : buildDiagnosticBlueprint({ pool: candidates, categoryWeights: weights, total: PRACTICE_ITEMS });
    planned = expandCases(ids, pool, groups, PRACTICE_ITEMS);
  } else if (input.mode === "daily") {
    const [seen, mastery] = await Promise.all([
      loadAttemptedIds(ctx),
      getCategoryMastery(ctx.supabase, ctx.user.id),
    ]);
    const passing = Number(exam.passing_ability);
    const masteryById = new Map(mastery.map((m) => [m.category_id, m]));
    // Weakest categories (low ability, high uncertainty) get up to 4x their test-plan share.
    const dailyWeights = Object.fromEntries(
      categories.map((c) => {
        const m = masteryById.get(c.id);
        const ability = m ? Number(m.ability) : 0;
        const uncertainty = m ? Number(m.uncertainty) : 1;
        const factor = Math.min(4, Math.max(0.25, Math.exp(passing - ability + 0.5 * uncertainty)));
        return [c.id, Number(c.weight) * factor];
      }),
    );
    const sum = Object.values(dailyWeights).reduce((a, b) => a + b, 0) || 1;
    for (const k of Object.keys(dailyWeights)) dailyWeights[k] /= sum;
    const candidates = shuffle(preferUnseen(selectablePool(pool, groups), seen, DAILY_ITEMS));
    const ids = buildDiagnosticBlueprint({
      pool: candidates,
      categoryWeights: dailyWeights,
      total: DAILY_ITEMS,
    });
    planned = expandCases(ids, pool, groups, DAILY_ITEMS);
  }

  if (planned ? planned.length === 0 : pool.length === 0) {
    throw new ApiError(422, "No questions are available for this session");
  }

  const state: SessionState = {
    v: 1,
    categoryId: input.categoryId ?? null,
    planned,
    minItems: exam.min_items,
    maxItems: planned ? planned.length : exam.max_items,
    currentItemId: null,
    ability: initialAbility(),
    answered: [],
  };

  const { data, error } = await ctx.supabase
    .from("exam_sessions")
    .insert({
      user_id: ctx.user.id,
      exam_id: exam.id,
      mode: input.mode as ExamSessionMode,
      result: state,
      ability_estimate: state.ability.theta,
    })
    .select("id")
    .single();
  if (error) throw new Error(`createSession: ${error.message}`);
  return { sessionId: data.id };
}

// ============================================================================
// Next item
// ============================================================================

export type CaseStudyPayload = { id: string; title: string; scenario: CaseScenario };

export type NextResult =
  | {
      done: false;
      question: DeliverableQuestion;
      caseStudy: CaseStudyPayload | null;
      progress: { answered: number; max: number };
    }
  | { done: true };

async function chooseNextId(
  ctx: AuthedContext,
  row: ExamSessionRow,
  state: SessionState,
  skip: Set<string>,
): Promise<string | null> {
  const answeredIds = new Set([...state.answered.map((a) => a.q), ...skip]);
  if (state.planned) return state.planned.find((id) => !answeredIds.has(id)) ?? null;

  // Simulation (CAT).
  const exam = await getExamById(ctx.supabase, row.exam_id);
  const answeredCount = state.answered.length;
  if (answeredCount >= state.maxItems) return null;
  if (
    answeredCount > 0 &&
    shouldStop({
      ability: state.ability,
      passingAbility: Number(exam.passing_ability),
      minItems: exam.min_items,
      maxItems: exam.max_items,
    }).stop
  ) {
    return null;
  }

  const [categories, pool] = await Promise.all([
    getExamCategories(ctx.supabase, exam.id),
    loadPool(ctx.supabase, exam.id),
  ]);
  const groups = caseGroups(pool);

  // Finish a case study once started.
  const last = state.answered.at(-1);
  const lastCase = last ? pool.find((p) => p.id === last.q)?.caseStudyId : null;
  if (lastCase) {
    const nextInCase = groups.get(lastCase)?.find((p) => !answeredIds.has(p.id));
    if (nextInCase) return nextInCase.id;
  }

  const categoryCounts: Record<string, number> = {};
  for (const a of state.answered) categoryCounts[a.c] = (categoryCounts[a.c] ?? 0) + 1;
  const next = selectNextItem({
    ability: state.ability,
    pool: selectablePool(pool, groups).map(({ id, categoryId, difficulty, discrimination }) => ({
      id,
      categoryId,
      difficulty,
      discrimination,
    })),
    answeredIds,
    categoryWeights: categoryWeights(categories),
    categoryCounts,
  });
  return next?.id ?? null;
}

export async function nextItem(ctx: AuthedContext, sessionId: string): Promise<NextResult> {
  const { row, state } = await loadSession(ctx, sessionId);
  if (row.finished_at) return { done: true };

  const skip = new Set<string>();
  let questionId: string | null =
    state.currentItemId && !state.answered.some((a) => a.q === state.currentItemId)
      ? state.currentItemId
      : null;

  // Retired / invalid items are skipped (bounded so a broken plan cannot loop forever).
  for (let attempt = 0; attempt < 25; attempt++) {
    if (!questionId) questionId = await chooseNextId(ctx, row, state, skip);
    if (!questionId) break;
    const question = await getLiveQuestion(ctx.supabase, questionId);
    if (question) {
      if (state.currentItemId !== question.id) {
        state.currentItemId = question.id;
        await saveState(ctx, sessionId, state);
      }
      let caseStudy: CaseStudyPayload | null = null;
      if (question.case_study_id) {
        const cs = await getCaseStudy(ctx.supabase, question.case_study_id);
        if (cs) {
          caseStudy = { id: cs.caseStudy.id, title: cs.caseStudy.title, scenario: cs.caseStudy.scenario };
        }
      }
      return { done: false, question: toDeliverable(question), caseStudy, progress: progressOf(state) };
    }
    skip.add(questionId);
    questionId = null;
  }

  if (state.currentItemId) {
    state.currentItemId = null;
    await saveState(ctx, sessionId, state);
  }
  return { done: true };
}

// ============================================================================
// Answer
// ============================================================================

export type AnswerResult = {
  correct: boolean;
  partialScore: number;
  reveal: { answer: QuestionAnswer; rationale: string } | null;
  progress: { answered: number; max: number };
};

export async function answerItem(
  ctx: AuthedContext,
  sessionId: string,
  input: z.infer<typeof answerSchema>,
): Promise<AnswerResult> {
  const response = parseResponse(input.response);
  if (!response) throw new ApiError(400, "Invalid response");

  const { row, state } = await loadSession(ctx, sessionId);
  if (row.finished_at) throw new ApiError(409, "Session is already finished");
  if (state.answered.some((a) => a.q === input.questionId)) {
    throw new ApiError(409, "Question already answered");
  }
  if (state.currentItemId !== input.questionId) {
    throw new ApiError(409, "Question is not the session's current item");
  }

  const { data: existing, error: existingError } = await ctx.supabase
    .from("attempts")
    .select("id")
    .eq("user_id", ctx.user.id)
    .eq("session_id", sessionId)
    .eq("question_id", input.questionId)
    .limit(1);
  if (existingError) throw new Error(`answerItem: ${existingError.message}`);
  if (existing && existing.length > 0) throw new ApiError(409, "Question already answered");

  const question = await getLiveQuestion(ctx.supabase, input.questionId);
  if (!question) throw new ApiError(404, "Question not found");

  const { score } = await recordAttempt(ctx.supabase, {
    userId: ctx.user.id,
    question,
    response,
    sessionId,
    timeMs: input.timeMs ?? null,
  });

  const item = { difficulty: Number(question.difficulty), discrimination: Number(question.discrimination) };
  state.ability = updateAbility(state.ability, item, score.partialScore);
  state.answered.push({ q: question.id, c: question.category_id, s: score.partialScore });
  state.currentItemId = null;
  await saveState(ctx, sessionId, state, { ability_estimate: state.ability.theta });

  const mastery = (await getCategoryMastery(ctx.supabase, ctx.user.id)).find(
    (m) => m.category_id === question.category_id,
  );
  const prior: Ability = mastery
    ? { theta: Number(mastery.ability), se: Number(mastery.uncertainty), n: mastery.attempts_count }
    : initialAbility();
  const updated = updateAbility(prior, item, score.partialScore);
  await upsertCategoryMastery(ctx.supabase, {
    userId: ctx.user.id,
    categoryId: question.category_id,
    ability: updated.theta,
    uncertainty: Math.max(0, updated.se),
    attemptsCount: (mastery?.attempts_count ?? 0) + 1,
  });

  if (!score.correct) {
    // Only due_at is written so an existing card keeps its FSRS stats; new cards get column defaults.
    const { error } = await ctx.supabase
      .from("review_queue")
      .upsert(
        {
          user_id: ctx.user.id,
          question_id: question.id,
          due_at: new Date(Date.now() + DAY_MS).toISOString(),
        },
        { onConflict: "user_id,question_id" },
      );
    if (error) throw new Error(`answerItem review_queue: ${error.message}`);
  }

  const showFeedback = row.mode === "practice" || row.mode === "daily";
  return {
    correct: score.correct,
    partialScore: score.partialScore,
    reveal: showFeedback ? { answer: question.answer, rationale: question.rationale } : null,
    progress: progressOf(state),
  };
}

// ============================================================================
// Finish
// ============================================================================

export type FinishResult = {
  sessionId: string;
  mode: ExamSessionMode;
  score: number;
  abilityEstimate: number;
  passProbability: number;
  passed: boolean | null;
  byCategory: { categoryId: string; name: string; correct: number; total: number }[];
};

const finishSchema = z.object({
  sessionId: z.string(),
  mode: z.enum(["diagnostic", "simulation", "practice", "daily"]),
  score: z.number(),
  abilityEstimate: z.number(),
  passProbability: z.number(),
  passed: z.boolean().nullable(),
  byCategory: z.array(
    z.object({ categoryId: z.string(), name: z.string(), correct: z.number(), total: z.number() }),
  ),
});

const clamp01 = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));

async function computeFinish(
  ctx: AuthedContext,
  row: ExamSessionRow,
): Promise<{ final: FinishResult; ability: Ability; passing: number; count: number }> {
  const exam = await getExamById(ctx.supabase, row.exam_id);
  const passing = Number(exam.passing_ability);
  const { data: attempts, error } = await ctx.supabase
    .from("attempts")
    .select("question_id, correct, partial_score")
    .eq("user_id", ctx.user.id)
    .eq("session_id", row.id);
  if (error) throw new Error(`finishSession attempts: ${error.message}`);
  const rows = attempts ?? [];

  const ids = [...new Set(rows.map((a) => a.question_id))];
  const meta = new Map<string, { category_id: string; difficulty: number; discrimination: number }>();
  if (ids.length > 0) {
    const { data: questions, error: qError } = await ctx.supabase
      .from("questions")
      .select("id, category_id, difficulty, discrimination")
      .in("id", ids);
    if (qError) throw new Error(`finishSession questions: ${qError.message}`);
    for (const q of questions ?? []) meta.set(q.id, q);
  }

  const categories = await getExamCategories(ctx.supabase, exam.id);
  const tally = new Map(categories.map((c) => [c.id, { correct: 0, total: 0 }]));
  const responses: { difficulty: number; discrimination: number; score: number }[] = [];
  let points = 0;
  for (const a of rows) {
    const partial = Number(a.partial_score);
    points += partial;
    const q = meta.get(a.question_id);
    if (!q) continue;
    responses.push({ difficulty: Number(q.difficulty), discrimination: Number(q.discrimination), score: partial });
    const t = tally.get(q.category_id);
    if (t) {
      t.total += 1;
      if (a.correct) t.correct += 1;
    }
  }

  const ability = responses.length > 0 ? estimateAbility(responses) : initialAbility();
  let passed: boolean | null = null;
  if (row.mode === "simulation" && responses.length > 0) {
    const verdict = shouldStop({
      ability,
      passingAbility: passing,
      minItems: exam.min_items,
      maxItems: exam.max_items,
    });
    if (verdict.stop && typeof verdict.passed === "boolean") passed = verdict.passed;
  }

  const final: FinishResult = {
    sessionId: row.id,
    mode: row.mode,
    score: rows.length > 0 ? clamp01(points / rows.length) : 0,
    abilityEstimate: ability.theta,
    passProbability: clamp01(passProbability(ability, passing)),
    passed,
    byCategory: categories.map((c) => ({
      categoryId: c.id,
      name: c.name,
      ...(tally.get(c.id) ?? { correct: 0, total: 0 }),
    })),
  };
  return { final, ability, passing, count: responses.length };
}

export async function finishSession(ctx: AuthedContext, sessionId: string): Promise<FinishResult> {
  const { row, state } = await loadSession(ctx, sessionId);
  if (row.finished_at) {
    const stored = finishSchema.safeParse(state.final);
    return stored.success ? stored.data : (await computeFinish(ctx, row)).final;
  }

  const { final, ability, passing, count } = await computeFinish(ctx, row);
  const next: SessionState = { ...state, currentItemId: null, final };
  // Conditional on finished_at IS NULL so concurrent finishes write (and snapshot) once.
  const { data: updated, error } = await ctx.supabase
    .from("exam_sessions")
    .update({
      finished_at: new Date().toISOString(),
      score: final.score,
      ability_estimate: final.abilityEstimate,
      result: next,
    })
    .eq("id", sessionId)
    .eq("user_id", ctx.user.id)
    .is("finished_at", null)
    .select("id");
  if (error) throw new Error(`finishSession: ${error.message}`);
  if (!updated || updated.length === 0) {
    const reloaded = await loadSession(ctx, sessionId);
    const stored = finishSchema.safeParse(reloaded.state.final);
    return stored.success ? stored.data : final;
  }

  // No snapshot for a session with zero answers: it would carry no evidence.
  if (count > 0) {
    const se = Math.max(0, ability.se);
    const p = final.passProbability;
    const lowRaw = clamp01(passProbability({ ...ability, theta: ability.theta - 1.96 * se }, passing));
    const highRaw = clamp01(passProbability({ ...ability, theta: ability.theta + 1.96 * se }, passing));
    const { error: snapError } = await ctx.supabase.from("readiness_snapshots").insert({
      user_id: ctx.user.id,
      exam_id: row.exam_id,
      probability: p,
      low: Math.min(p, lowRaw, highRaw),
      high: Math.max(p, lowRaw, highRaw),
    });
    if (snapError) throw new Error(`finishSession readiness_snapshots: ${snapError.message}`);
  }

  return final;
}
