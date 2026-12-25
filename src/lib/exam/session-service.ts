import "server-only";

import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { trustedClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { getAccess, getPaidWindow } from "@/lib/billing/access";
import { diagnosticLength } from "@/lib/billing/pricing";
import { computeReadiness, passEstimate, passingAbility } from "@/lib/exam/readiness";
import type { Database } from "@/types/database";
import type {
  CaseScenario,
  DeliverableQuestion,
  ExamSessionMode,
  ExamSessionRow,
  QuestionAnswer,
  ScoreResult,
} from "@/types/exam";
import {
  buildDiagnosticBlueprint,
  estimateAbility,
  initialAbility,
  updateAbility,
} from "@/lib/exam/engine";
import {
  getActiveTest,
  getCaseStudy,
  getCategoryMastery,
  getLiveQuestion,
  recordAttempt,
  upsertCategoryMastery,
} from "./queries";
import { loadLatestResults } from "./bank";
import {
  SENIOR_RULES,
  questionNumber,
  testByExamId,
  testByVersion,
  topicWeights,
  type CivicsTest,
  type TestRules,
} from "./civics";
import { CIVICS_RULES } from "@/lib/interview/scores";
import { EXAM_FORMATS, withoutLocal, type PoolItem } from "./exam-sets";
import { withLocalAnswer } from "./local-answers";
import { parseResponse, toDeliverable } from "./schemas";
import { isBlank } from "./short-answer";

// Exam-session service behind the /api/exam/sessions route handlers.
//
// Session state lives in exam_sessions.result (jsonb) with this shape (SessionState):
//   { v: 1, categoryId, planned, minItems, maxItems, currentItemId, pendingItemId?, ability,
//     answered, exam?, final? }
//   - planned:       the session's question ids, in order
//   - currentItemId: item served by /next and not yet answered
//   - pendingItemId: item claimed by an in-flight /answer (claim → recordAttempt → apply);
//                    reconcile() repairs it if the request died part-way
//   - answered:      one entry per scored item, in order ({ q: questionId, c: categoryId, s: partialScore })
//   - ability:       running AbilityState ({ theta, se, n }); mirrored to exam_sessions.ability_estimate
//   - exam:          practice exams only (mode "simulation"), see practice-exams.ts
//   - final:         the finish payload, written once by finishSession (makes finish idempotent)
// Answer keys never leave this module before the item is answered: /next sends toDeliverable().

type Client = SupabaseClient<Database>;
export type ItemParams = { id: string; categoryId: string; difficulty: number; discrimination: number };

export const SESSION_MODES = ["diagnostic", "simulation", "practice", "daily"] as const;

const PRACTICE_ITEMS = 10;
const DAILY_ITEMS = 20;
/** Answers looked at, newest first, to avoid repeating questions. */
const ATTEMPTS_READ = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

// ============================================================================
// HTTP plumbing shared by the route handlers
// ============================================================================

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Extra fields merged into the `{ error }` JSON body. */
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export type AuthedContext = {
  /** The learner's own access (RLS applies). */
  supabase: Client;
  /** Answer keys and session writes. Skips RLS: always filter by `user.id`. */
  trusted: Client;
  user: { id: string };
};

/**
 * Runs a handler with an authenticated client; maps ApiError / unexpected errors to `{ error }` JSON.
 * Every response is marked `Cache-Control: no-store` (per-user, never cacheable).
 */
export async function withAuth(
  fn: (ctx: AuthedContext) => Promise<NextResponse>,
): Promise<NextResponse> {
  let res: NextResponse;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new ApiError(401, "Not signed in");
    res = await fn({ supabase, trusted: trustedClient(supabase), user });
  } catch (err) {
    if (err instanceof ApiError) {
      res = NextResponse.json({ error: err.message, ...err.extra }, { status: err.status });
    } else {
      console.error("[exam] session API error", err);
      res = NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  }
  res.headers.set("Cache-Control", "no-store");
  return res;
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
  /** Practice exams (mode "simulation") have their own route, see practice-exams.ts. */
  mode: z.enum(["diagnostic", "practice", "daily"]),
  categoryId: z.guid().optional(),
  /** Item count for practice / daily (default 10 / 20). */
  count: z.number().int().min(5).max(60).optional(),
  /** Practice only: only questions on the 65/20 list. */
  senior: z.boolean().optional(),
  /** Practice only: questions not answered yet, or answered wrong last time. */
  show: z.enum(["all", "new", "missed"]).optional(),
  /** Practice only: the civics part of a mock interview, with questions from this list. */
  interview: z.enum(["2025", "2008"]).optional(),
  /** With `interview`: as many questions as on the real test. */
  full: z.boolean().optional(),
});

export const answerSchema = z.object({
  questionId: z.guid(),
  response: z.unknown(),
  timeMs: z.number().int().nonnegative().max(DAY_MS).nullable().optional(),
});

// ============================================================================
// Session state
// ============================================================================

const abilitySchema = z.object({ theta: z.number(), se: z.number(), n: z.number() });


/** What a practice exam keeps while it is open. Nothing is scored until it is submitted. */
const practiceExamSchema = z.object({
  format: z.enum(EXAM_FORMATS),
  /** Which practice exam of that format, from 1. */
  number: z.number().int().positive(),
  /** Answers so far, by question id. */
  draft: z.record(z.string(), z.array(z.string())),
  marked: z.array(z.string()),
  /** Time spent on the exam screen. */
  elapsedMs: z.number(),
  /** Goes up with every save, so two saves at once can't undo each other. */
  rev: z.number().int().default(0),
});

export type PracticeExamState = z.infer<typeof practiceExamSchema>;

const stateSchema = z.object({
  v: z.literal(1),
  categoryId: z.string().nullable(),
  planned: z.array(z.string()).nullable(),
  minItems: z.number(),
  maxItems: z.number(),
  currentItemId: z.string().nullable(),
  pendingItemId: z.string().nullable().optional(),
  ability: abilitySchema,
  answered: z.array(z.object({ q: z.string(), c: z.string(), s: z.number() })),
  exam: practiceExamSchema.optional(),
  final: z.record(z.string(), z.unknown()).optional(),
});

export type SessionState = z.infer<typeof stateSchema>;

export type LoadedSession = { row: ExamSessionRow; state: SessionState };

const sessionIdSchema = z.guid();

export async function loadSession(ctx: AuthedContext, sessionId: string): Promise<LoadedSession> {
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
  const { error } = await ctx.trusted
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

/** Item metadata (no keys) of the live questions on a civics test's official list. */
export async function loadPool(supabase: Client, test: CivicsTest): Promise<PoolItem[]> {
  const rows = await fetchAll((from, to) =>
    supabase
      .from("questions")
      .select("id, category_id, difficulty, discrimination, case_study_id, case_position")
      .eq("exam_id", test.examId)
      .eq("status", "live")
      .order("id")
      .range(from, to),
  );
  return rows.map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    difficulty: Number(r.difficulty),
    discrimination: Number(r.discrimination),
    caseStudyId: r.case_study_id,
    casePosition: r.case_position,
  }));
}

/** IRT parameters of one question (any status the user can read), or null. */
async function getItemParams(supabase: Client, questionId: string): Promise<ItemParams | null> {
  const { data, error } = await supabase
    .from("questions")
    .select("id, category_id, difficulty, discrimination")
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw new Error(`getItemParams: ${error.message}`);
  return data
    ? {
        id: data.id,
        categoryId: data.category_id,
        difficulty: Number(data.difficulty),
        discrimination: Number(data.discrimination),
      }
    : null;
}

async function loadAttemptedIds(ctx: AuthedContext): Promise<Set<string>> {
  const rows = await fetchAll(
    (from, to) =>
      ctx.supabase
        .from("attempts")
        .select("question_id")
        .eq("user_id", ctx.user.id)
        .order("created_at", { ascending: false })
        .order("id")
        .range(from, to),
    ATTEMPTS_READ,
  );
  return new Set(rows.map((r) => r.question_id));
}

/**
 * Questions in a diagnostic or simulation the learner has not finished, answered or still to come.
 * Practice shows answers straight away, so it should not use these while there are others.
 */
async function loadOpenExamItems(ctx: AuthedContext): Promise<Set<string>> {
  const { data, error } = await ctx.supabase
    .from("exam_sessions")
    .select("result")
    .eq("user_id", ctx.user.id)
    .in("mode", ["diagnostic", "simulation"])
    .is("finished_at", null);
  if (error) throw new Error(`loadOpenExamItems: ${error.message}`);
  const ids = new Set<string>();
  for (const row of data ?? []) {
    const { data: state } = stateSchema.safeParse(row.result);
    if (!state) continue;
    for (const id of state.planned ?? []) ids.add(id);
    for (const { q } of state.answered) ids.add(q);
    if (state.currentItemId) ids.add(state.currentItemId);
    if (state.pendingItemId) ids.add(state.pendingItemId);
  }
  return ids;
}

/** Leaves out open-exam items, unless that would make the set shorter than `total`. */
function avoidOpenExam(pool: PoolItem[], open: Set<string>, total: number): PoolItem[] {
  const rest = pool.filter((p) => !open.has(p.id));
  return rest.length >= total ? rest : pool;
}

async function findSessionAttempt(ctx: AuthedContext, sessionId: string, questionId: string) {
  const { data, error } = await ctx.supabase
    .from("attempts")
    .select("correct, partial_score")
    .eq("user_id", ctx.user.id)
    .eq("session_id", sessionId)
    .eq("question_id", questionId)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`findSessionAttempt: ${error.message}`);
  return data ? { correct: data.correct, partialScore: Number(data.partial_score) } : null;
}

// ============================================================================
// Case-study handling + plan building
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

/**
 * Randomised, weighted plan of `total` items from `pool`: draws from items the learner has
 * not attempted first, then pads with previously seen items if unseen ones run out.
 */
function samplePlan(
  pool: PoolItem[],
  seen: Set<string>,
  weights: Record<string, number>,
  total: number,
): string[] {
  const groups = caseGroups(pool);
  const selectable = selectablePool(pool, groups);
  const unseen = selectable.filter((p) => !seen.has(p.id));
  const ids = buildDiagnosticBlueprint({ pool: unseen, categoryWeights: weights, total, rng: Math.random });
  if (ids.length < total) {
    const seenItems = selectable.filter((p) => seen.has(p.id));
    ids.push(
      ...buildDiagnosticBlueprint({
        pool: seenItems,
        categoryWeights: weights,
        total: total - ids.length,
        rng: Math.random,
      }),
    );
  }
  return expandCases(ids, pool, groups, total);
}

// ============================================================================
// Create
// ============================================================================

export async function createSession(
  ctx: AuthedContext,
  input: z.infer<typeof createSessionSchema>,
): Promise<{ sessionId: string }> {
  if (input.categoryId && input.mode !== "practice") {
    throw new ApiError(400, "categoryId is only supported for practice sessions");
  }
  if (input.count !== undefined && input.mode !== "practice" && input.mode !== "daily") {
    throw new ApiError(400, "count is only supported for practice and daily sessions");
  }

  if ((input.show || input.senior) && input.mode !== "practice") {
    throw new ApiError(400, "show and senior are only supported for practice sessions");
  }

  const test = input.interview ? testByVersion(input.interview) : await getActiveTest(ctx.supabase, ctx.user.id);
  if (input.categoryId && !test.topics.some((t) => t.id === input.categoryId)) {
    throw new ApiError(400, "Unknown categoryId");
  }
  if (input.interview && (input.mode !== "practice" || !(await getPaidWindow(ctx.supabase, ctx.user.id)).isPaid)) {
    throw new ApiError(402, "The mock interview comes with full access.");
  }
  const pool = await loadPool(ctx.supabase, test);
  const weights = topicWeights(test);
  let planned: string[];

  if (input.mode === "diagnostic") {
    const checkable = withoutLocal(pool, test);
    const total = diagnosticLength((await getPaidWindow(ctx.supabase, ctx.user.id)).isPaid);
    const groups = caseGroups(checkable);
    const ids = buildDiagnosticBlueprint({
      pool: shuffle(selectablePool(checkable, groups)),
      categoryWeights: weights,
      total,
    });
    planned = expandCases(ids, checkable, groups, total);
  } else if (input.interview) {
    planned = shuffle(samplePlan(withoutLocal(pool, test), new Set(), weights, (input.full ? test : CIVICS_RULES).asked));
  } else if (input.mode === "practice") {
    const total = input.count ?? PRACTICE_ITEMS;
    const { categoryId, senior, show = "all" } = input;
    const [results, openItems] = await Promise.all([
      loadLatestResults(ctx.supabase, ctx.user.id),
      loadOpenExamItems(ctx),
    ]);
    const matching = pool.filter(
      (p) =>
        (!categoryId || p.categoryId === categoryId) &&
        (!senior || test.senior.includes(questionNumber(p.id))) &&
        (show === "all" || (show === "new" ? !results.has(p.id) : results.get(p.id) === false)),
    );
    planned = samplePlan(
      avoidOpenExam(matching, openItems, total),
      new Set(results.keys()),
      categoryId ? { [categoryId]: 1 } : weights,
      total,
    );
  } else {
    const total = input.count ?? DAILY_ITEMS;
    const [seen, openItems, mastery] = await Promise.all([
      loadAttemptedIds(ctx),
      loadOpenExamItems(ctx),
      getCategoryMastery(ctx.supabase, ctx.user.id),
    ]);
    const passing = passingAbility(test);
    const masteryById = new Map(mastery.map((m) => [m.category_id, m]));
    // Weakest categories (low ability, high uncertainty) get up to 4x their test-plan share.
    const dailyWeights = Object.fromEntries(
      test.topics.map((c) => {
        const m = masteryById.get(c.id);
        const ability = m ? Number(m.ability) : 0;
        const uncertainty = m ? Number(m.uncertainty) : 1;
        const factor = Math.min(4, Math.max(0.25, Math.exp(passing - ability + 0.5 * uncertainty)));
        return [c.id, c.weight * factor];
      }),
    );
    const sum = Object.values(dailyWeights).reduce((a, b) => a + b, 0) || 1;
    for (const k of Object.keys(dailyWeights)) dailyWeights[k] /= sum;
    planned = samplePlan(avoidOpenExam(pool, openItems, total), seen, dailyWeights, total);
  }

  if (planned.length === 0) {
    throw new ApiError(422, "No questions are available for this session");
  }

  return insertSession(ctx, test, input.mode, planned, { categoryId: input.categoryId });
}

/** Stores a new session with its questions chosen. */
export async function insertSession(
  ctx: AuthedContext,
  test: CivicsTest,
  mode: ExamSessionMode,
  planned: string[],
  extra: { categoryId?: string; exam?: PracticeExamState } = {},
): Promise<{ sessionId: string }> {
  const state: SessionState = {
    v: 1,
    categoryId: extra.categoryId ?? null,
    planned,
    minItems: planned.length,
    maxItems: planned.length,
    currentItemId: null,
    pendingItemId: null,
    ability: initialAbility(),
    answered: [],
    ...(extra.exam ? { exam: extra.exam } : {}),
  };
  const { data, error } = await ctx.trusted
    .from("exam_sessions")
    .insert({
      user_id: ctx.user.id,
      exam_id: test.examId,
      mode,
      result: state,
      ability_estimate: state.ability.theta,
    })
    .select("id")
    .single();
  if (error) throw new Error(`insertSession: ${error.message}`);
  return { sessionId: data.id };
}

// ============================================================================
// Shared answer side effects + reconciliation
// ============================================================================

/**
 * Applies a recorded attempt to the session (ability, answered list, pointers cleared), then
 * updates the category's mastery and, when incorrect, schedules a review for tomorrow.
 * The session state is saved first so a failure afterwards is never double-counted.
 *
 * The save is conditional on the stored state still pointing at the item (`guard` names the
 * pointer field that held it: `pendingItemId` after an /answer claim, or whichever pointer the
 * repair step found it in). Only the request whose update matches a row applies the mastery and
 * review_queue writes; a concurrent /answer, /next or /finish that loses the race skips them, so
 * side effects run once.
 */
async function applyAttempt(
  ctx: AuthedContext,
  sessionId: string,
  state: SessionState,
  item: ItemParams,
  score: ScoreResult,
  guard: "pendingItemId" | "currentItemId",
): Promise<void> {
  state.ability = updateAbility(state.ability, item, score.partialScore);
  state.answered.push({ q: item.id, c: item.categoryId, s: score.partialScore });
  state.currentItemId = null;
  state.pendingItemId = null;
  const { data: savedRows, error: saveError } = await ctx.trusted
    .from("exam_sessions")
    .update({ result: state, ability_estimate: state.ability.theta })
    .eq("id", sessionId)
    .eq("user_id", ctx.user.id)
    .eq(`result->>${guard}`, item.id)
    .select("id");
  if (saveError) throw new Error(`applyAttempt saveState: ${saveError.message}`);
  // Another request already applied this attempt (and owns the mastery/review writes).
  if (!savedRows || savedRows.length === 0) return;

  await refreshMastery(ctx, [item.categoryId]);
  if (!score.correct) await scheduleReview(ctx, [item.id]);
}

/**
 * Works out what the learner knows in each topic from their latest answer to each question.
 * The official list is short and people go through it many times, so an old mistake must not
 * outweigh getting it right since. Running it twice gives the same result.
 */
export async function refreshMastery(ctx: AuthedContext, categoryIds: string[]): Promise<void> {
  for (const categoryId of new Set(categoryIds)) {
    const { data: questions, error } = await ctx.supabase
      .from("questions")
      .select("id, difficulty, discrimination")
      .eq("category_id", categoryId)
      .eq("status", "live");
    if (error) throw new Error(`refreshMastery questions: ${error.message}`);
    const params = new Map((questions ?? []).map((q) => [q.id, q]));
    if (params.size === 0) continue;
    const attempts = await fetchAll(
      (from, to) =>
        ctx.supabase
          .from("attempts")
          .select("question_id, partial_score")
          .eq("user_id", ctx.user.id)
          .in("question_id", [...params.keys()])
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      ATTEMPTS_READ,
    );
    const latest = new Map<string, number>();
    for (const a of attempts) if (!latest.has(a.question_id)) latest.set(a.question_id, Number(a.partial_score));
    const ability = estimateAbility(
      [...latest].map(([id, score]) => ({
        difficulty: Number(params.get(id)?.difficulty ?? 0),
        discrimination: Number(params.get(id)?.discrimination ?? 1),
        score,
      })),
    );
    await upsertCategoryMastery(ctx.supabase, {
      userId: ctx.user.id,
      categoryId,
      ability: ability.theta,
      uncertainty: Math.max(0, ability.se),
      attemptsCount: latest.size,
    });
  }
}

/** Brings missed questions back tomorrow. */
export async function scheduleReview(ctx: AuthedContext, questionIds: string[]): Promise<void> {
  if (questionIds.length === 0) return;
  const dueAt = new Date(Date.now() + DAY_MS).toISOString();
  // Only due_at is written so an existing card keeps its FSRS stats; new cards get column defaults.
  const { error } = await ctx.trusted.from("review_queue").upsert(
    questionIds.map((id) => ({ user_id: ctx.user.id, question_id: id, due_at: dueAt })),
    { onConflict: "user_id,question_id" },
  );
  if (error) throw new Error(`scheduleReview: ${error.message}`);
}

/**
 * Repairs state left behind by an interrupted /answer. If the current (or claimed) item already
 * has an attempt in this session, the answered entry is rebuilt from that row; if a claim has no
 * attempt, the item is handed back as the current item. Mutates and persists `state`.
 */
async function reconcile(ctx: AuthedContext, sessionId: string, state: SessionState): Promise<void> {
  const candidate = state.pendingItemId ?? state.currentItemId;
  if (!candidate) return;

  if (state.answered.some((a) => a.q === candidate)) {
    state.currentItemId = null;
    state.pendingItemId = null;
    await saveState(ctx, sessionId, state);
    return;
  }

  const attempt = await findSessionAttempt(ctx, sessionId, candidate);
  if (attempt) {
    const item = await getItemParams(ctx.supabase, candidate);
    if (item) {
      const guard = state.pendingItemId ? "pendingItemId" : "currentItemId";
      await applyAttempt(ctx, sessionId, state, item, attempt, guard);
    } else {
      // Question no longer readable (retired): count the score without an ability update.
      state.answered.push({ q: candidate, c: "", s: attempt.partialScore });
      state.currentItemId = null;
      state.pendingItemId = null;
      await saveState(ctx, sessionId, state);
    }
    return;
  }

  if (state.pendingItemId) {
    // Hand the claimed item back only if it is still pending in the stored row. If an in-flight
    // /answer applied it after we read the state, our copy is stale: writing it would put the
    // item back as current and a later repair would apply it twice.
    const pending = state.pendingItemId;
    state.currentItemId = pending;
    state.pendingItemId = null;
    const { data, error } = await ctx.trusted
      .from("exam_sessions")
      .update({ result: state })
      .eq("id", sessionId)
      .eq("user_id", ctx.user.id)
      .eq("result->>pendingItemId", pending)
      .select("id");
    if (error) throw new Error(`reconcile hand-back: ${error.message}`);
    // 503 makes the runner retry with fresh state.
    if (!data || data.length === 0) throw new ApiError(503, "Session was updated by another request; retry");
  }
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

/** The first question not answered yet, or null when the session is over. */
function chooseNextId(state: SessionState, skip: Set<string>): string | null {
  const done = new Set([...state.answered.map((a) => a.q), ...skip]);
  return state.planned?.find((id) => !done.has(id)) ?? null;
}

export async function nextItem(ctx: AuthedContext, sessionId: string): Promise<NextResult> {
  const { row, state } = await loadSession(ctx, sessionId);
  if (row.finished_at) return { done: true };
  // Practice exams are answered all at once, see practice-exams.ts.
  if (row.mode === "simulation") throw new ApiError(409, "This is a practice exam");

  await reconcile(ctx, sessionId, state);

  const skip = new Set<string>();
  let questionId: string | null = state.currentItemId;

  // Retired / invalid items are skipped (bounded so a broken plan cannot loop forever).
  for (let attempt = 0; attempt < 25; attempt++) {
    if (!questionId) questionId = chooseNextId(state, skip);
    if (!questionId) break;
    const question = await getLiveQuestion(ctx.trusted, questionId);
    if (question) {
      if (state.currentItemId !== question.id) {
        state.currentItemId = question.id;
        await saveState(ctx, sessionId, state);
      }
      let caseStudy: CaseStudyPayload | null = null;
      if (question.case_study_id) {
        const cs = await getCaseStudy(ctx.trusted, question.case_study_id);
        if (cs) {
          caseStudy = { id: cs.caseStudy.id, title: cs.caseStudy.title, scenario: cs.caseStudy.scenario };
        }
      }
      return { done: false, question: toDeliverable(question), caseStudy, progress: progressOf(state) };
    }
    skip.add(questionId);
    questionId = null;
  }

  state.currentItemId = null;
  await saveState(ctx, sessionId, state);
  return { done: true };
}

// ============================================================================
// Answer
// ============================================================================

export type AnswerResult = {
  /** null in a diagnostic (no feedback until the end). */
  correct: boolean | null;
  partialScore: number | null;
  reveal: { answer: QuestionAnswer; rationale: string } | null;
  progress: { answered: number; max: number };
};

const isDuplicateError = (err: unknown) =>
  err instanceof Error && /duplicate key|attempts_session_question_uniq/i.test(err.message);

export async function answerItem(
  ctx: AuthedContext,
  sessionId: string,
  input: z.infer<typeof answerSchema>,
): Promise<AnswerResult> {
  const response = parseResponse(input.response);
  if (!response) throw new ApiError(400, "Invalid response");

  const { row, state } = await loadSession(ctx, sessionId);
  if (row.finished_at) throw new ApiError(409, "Session is already finished");
  if (row.mode === "simulation") throw new ApiError(409, "This is a practice exam");

  await reconcile(ctx, sessionId, state);
  if (state.answered.some((a) => a.q === input.questionId)) {
    throw new ApiError(409, "Question already answered");
  }
  if (state.currentItemId !== input.questionId) {
    throw new ApiError(409, "Question is not the session's current item");
  }

  const access = await getAccess(ctx.supabase, ctx.user.id);
  if (!access.canAnswer) {
    throw new ApiError(402, "free_limit_reached", {
      questionsUsed: access.questionsUsedThisMonth,
      freeLimit: access.freeLimit,
    });
  }

  const found = await getLiveQuestion(ctx.trusted, input.questionId);
  if (!found) throw new ApiError(404, "Question not found");
  const question = await withLocalAnswer(found);

  // Claim the item atomically: only one request can move it from current → pending.
  const claimed: SessionState = { ...state, currentItemId: null, pendingItemId: input.questionId };
  const { data: claimRows, error: claimError } = await ctx.trusted
    .from("exam_sessions")
    .update({ result: claimed })
    .eq("id", sessionId)
    .eq("user_id", ctx.user.id)
    .is("finished_at", null)
    .eq("result->>currentItemId", input.questionId)
    .select("id");
  if (claimError) throw new Error(`answerItem claim: ${claimError.message}`);
  if (!claimRows || claimRows.length === 0) throw new ApiError(409, "Question already answered");

  let score: ScoreResult;
  try {
    ({ score } = await recordAttempt(ctx.trusted, {
      userId: ctx.user.id,
      question,
      response,
      sessionId,
      timeMs: input.timeMs ?? null,
    }));
  } catch (err) {
    if (isDuplicateError(err)) throw new ApiError(409, "Question already answered");
    // Hand the item back so the learner can retry (best effort).
    await saveState(ctx, sessionId, { ...claimed, currentItemId: input.questionId, pendingItemId: null }).catch(
      () => undefined,
    );
    // Parallel answers that passed the check above are stopped by a database trigger (0006).
    if (err instanceof Error && err.message.includes("free_limit_reached")) {
      throw new ApiError(402, "free_limit_reached", {
        questionsUsed: access.freeLimit,
        freeLimit: access.freeLimit,
      });
    }
    throw err;
  }

  await applyAttempt(
    ctx,
    sessionId,
    claimed,
    {
      id: question.id,
      categoryId: question.category_id,
      difficulty: Number(question.difficulty),
      discrimination: Number(question.discrimination),
    },
    score,
    "pendingItemId",
  );

  const showFeedback = row.mode === "practice" || row.mode === "daily";
  return {
    correct: showFeedback ? score.correct : null,
    partialScore: showFeedback ? score.partialScore : null,
    reveal: showFeedback ? { answer: question.answer, rationale: question.rationale } : null,
    progress: progressOf(claimed),
  };
}

// ============================================================================
// Finish
// ============================================================================

const finishSchema = z.object({
  sessionId: z.string(),
  mode: z.enum(SESSION_MODES),
  score: z.number(),
  abilityEstimate: z.number(),
  passProbability: z.number(),
  passed: z.boolean().nullable(),
  byCategory: z.array(
    z.object({ categoryId: z.string(), name: z.string(), correct: z.number(), total: z.number() }),
  ),
});

export type FinishResult = z.infer<typeof finishSchema>;

/** Pass mark of a session: the 65/20 rules for that format, otherwise those of the full test. */
const rulesOf = (test: CivicsTest, state: SessionState): TestRules =>
  state.exam?.format === "senior" ? SENIOR_RULES : test;

const clamp01 = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));

async function computeFinish(
  ctx: AuthedContext,
  row: ExamSessionRow,
  state: SessionState,
): Promise<{ final: FinishResult; test: CivicsTest }> {
  const test = testByExamId(row.exam_id);
  if (!test) throw new ApiError(410, "This session belongs to an exam that is no longer available");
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

  const tally = new Map(test.topics.map((t) => [t.id, { correct: 0, total: 0 }]));
  const responses: { difficulty: number; discrimination: number; score: number }[] = [];
  let points = 0;
  let correct = 0;
  for (const a of rows) {
    const partial = Number(a.partial_score);
    points += partial;
    if (a.correct) correct += 1;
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
  const rules = rulesOf(test, state);
  const final: FinishResult = {
    sessionId: row.id,
    mode: row.mode,
    score: rows.length > 0 ? clamp01(points / rows.length) : 0,
    abilityEstimate: ability.theta,
    passProbability: clamp01(passEstimate(ability.theta, ability.se, test).probability),
    passed: row.mode === "simulation" && rows.length > 0 ? correct >= rules.need : null,
    byCategory: test.topics.map((t) => ({
      categoryId: t.id,
      name: t.name,
      ...(tally.get(t.id) ?? { correct: 0, total: 0 }),
    })),
  };
  return { final, test };
}

export async function finishSession(ctx: AuthedContext, sessionId: string): Promise<FinishResult> {
  const { row, state } = await loadSession(ctx, sessionId);
  if (row.finished_at) {
    const stored = finishSchema.safeParse(state.final);
    return stored.success ? stored.data : (await computeFinish(ctx, row, state)).final;
  }

  // Land any attempt left half-applied so mastery and the summary agree.
  await reconcile(ctx, sessionId, state);

  const { final, test } = await computeFinish(ctx, row, state);
  const next: SessionState = { ...state, currentItemId: null, pendingItemId: null, final };
  // Conditional on finished_at IS NULL so concurrent finishes write (and snapshot) once.
  const { data: updated, error } = await ctx.trusted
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

  // Readiness is the learner's overall standing across categories, not just this session.
  const mastery = await getCategoryMastery(ctx.supabase, ctx.user.id);
  const readiness = computeReadiness({
    mastery: mastery.map((m) => ({
      categoryId: m.category_id,
      ability: Number(m.ability),
      uncertainty: Number(m.uncertainty),
      attemptsCount: m.attempts_count,
    })),
    weights: topicWeights(test),
    rules: test,
  });
  const p = clamp01(readiness.probability);
  const { error: snapError } = await ctx.supabase.from("readiness_snapshots").insert({
    user_id: ctx.user.id,
    exam_id: row.exam_id,
    probability: p,
    low: Math.min(p, clamp01(readiness.low)),
    high: Math.max(p, clamp01(readiness.high)),
  });
  // The finish update has committed, so a retry would return the stored result and never get
  // here again: log instead of failing a request whose outcome is already final.
  if (snapError) console.error(`finishSession readiness_snapshots: ${snapError.message}`);

  return final;
}

/** Opens a finished practice session again, for a mock interview whose civics part ended too early. */
export async function reopenPractice(ctx: AuthedContext, sessionId: string): Promise<void> {
  const { row, state } = await loadSession(ctx, sessionId);
  if (row.mode !== "practice") throw new ApiError(409, "Only practice can go on");
  if (!row.finished_at) return;
  const { error } = await ctx.trusted
    .from("exam_sessions")
    .update({ finished_at: null, result: { ...state, final: undefined } })
    .eq("id", sessionId)
    .eq("user_id", ctx.user.id);
  if (error) throw new Error(`reopenPractice: ${error.message}`);
}

// ============================================================================
// Count an answer as correct
// ============================================================================

/**
 * The learner said an official answer in other words and the check missed it. Only for their own
 * answers, once they have seen the official ones, and never for a blank.
 */
export async function acceptAnswer(ctx: AuthedContext, sessionId: string, id: string): Promise<void> {
  const { row, state } = await loadSession(ctx, sessionId);
  if (!row.finished_at && row.mode !== "practice" && row.mode !== "daily") {
    throw new ApiError(409, "Finish this session first");
  }
  const [{ data: attempt, error }, { data: question, error: qError }] = await Promise.all([
    ctx.supabase
      .from("attempts")
      .select("id, response, correct")
      .eq("user_id", ctx.user.id)
      .eq("session_id", sessionId)
      .eq("question_id", id)
      .maybeSingle(),
    ctx.supabase.from("questions").select("id, category_id").eq("id", id).maybeSingle(),
  ]);
  if (error || qError) throw new Error(`acceptAnswer: ${(error ?? qError)?.message}`);
  if (!attempt || !question) throw new ApiError(404, "Answer not found");
  if (attempt.response.type !== "short_answer" || isBlank(attempt.response.answers)) {
    throw new ApiError(400, "Only an answer you gave can count as correct");
  }

  if (!attempt.correct) {
    const { error: writeError } = await ctx.trusted
      .from("attempts")
      .update({ correct: true, partial_score: 1 })
      .eq("id", attempt.id)
      .eq("user_id", ctx.user.id);
    if (writeError) throw new Error(`acceptAnswer: ${writeError.message}`);
  }
  // The rest repeats safely, so a request that failed half way can be sent again.
  // A review card that this answer created goes away; one with a history stays.
  const { error: cardError } = await ctx.trusted
    .from("review_queue")
    .delete()
    .eq("user_id", ctx.user.id)
    .eq("question_id", id)
    .eq("reps", 0);
  if (cardError) throw new Error(`acceptAnswer review_queue: ${cardError.message}`);
  await refreshMastery(ctx, [question.category_id]);

  if (!row.finished_at) return;
  // Two answers accepted at the same moment: whoever writes last must have counted both, so
  // count again after writing and repeat if something changed in between.
  let { final } = await computeFinish(ctx, row, state);
  for (let tries = 0; tries < 5; tries++) {
    const { error: finalError } = await ctx.trusted
      .from("exam_sessions")
      .update({ result: { ...state, final }, score: final.score, ability_estimate: final.abilityEstimate })
      .eq("id", sessionId)
      .eq("user_id", ctx.user.id);
    if (finalError) throw new Error(`acceptAnswer session: ${finalError.message}`);
    const again = (await computeFinish(ctx, row, state)).final;
    if (again.score === final.score) return;
    final = again;
  }
}
