import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type {
  AttemptRow,
  CaseStudyRow,
  CategoryMasteryRow,
  EntitlementRow,
  ExamCategoryRow,
  ExamProfileRow,
  ExamRow,
  PlanTier,
  Question,
  QuestionResponse,
  QuestionType,
  ScoreResult,
} from "@/types/exam";
import { NCLEX_RN_SLUG } from "./constants";
import { safeParseQuestion } from "./schemas";
import { scoreResponse } from "./scoring";

// Typed server-side data helpers for exam prep.
//
// Every helper takes the Supabase client as its first argument (same pattern as
// src/lib/mastery.ts). Get one with:
//
//   import { createClient } from "@/lib/supabase/server";
//   const supabase = await createClient();
//
// RLS applies: user-scoped helpers only see/write the signed-in user's rows,
// and `userId` must equal auth.uid() or the write is rejected.
//
// Error convention: "not found" returns null / []; any database error throws.

type Client = SupabaseClient<Database>;

function fail(context: string, error: { message: string }): never {
  throw new Error(`${context}: ${error.message}`);
}

// ============================================================================
// Reference data
// ============================================================================

export async function getExamBySlug(
  supabase: Client,
  slug: string = NCLEX_RN_SLUG,
): Promise<ExamRow | null> {
  const { data, error } = await supabase.from("exams").select("*").eq("slug", slug).maybeSingle();
  if (error) fail("getExamBySlug", error);
  return data;
}

/** Categories of an exam ordered by test-plan order. */
export async function getExamCategories(
  supabase: Client,
  examId: string,
): Promise<ExamCategoryRow[]> {
  const { data, error } = await supabase
    .from("exam_categories")
    .select("*")
    .eq("exam_id", examId)
    .order("sort_order");
  if (error) fail("getExamCategories", error);
  return data ?? [];
}

// ============================================================================
// Questions
// ============================================================================

export type LiveQuestionFilter = {
  categoryId: string;
  /** Max rows returned (default 20). Order is by created_at; shuffle in the caller. */
  limit?: number;
  /** Question ids to skip (e.g. already seen this session). */
  excludeIds?: string[];
  /** Restrict to these item types. */
  types?: QuestionType[];
  /** Include items that belong to a case study (default false: standalone only). */
  includeCaseItems?: boolean;
};

/**
 * Live questions for one category, validated into the typed `Question` union.
 * Rows whose jsonb payload fails validation are skipped (and logged).
 */
export async function getLiveQuestionsByCategory(
  supabase: Client,
  filter: LiveQuestionFilter,
): Promise<Question[]> {
  let query = supabase
    .from("questions")
    .select("*")
    .eq("category_id", filter.categoryId)
    .eq("status", "live")
    .order("created_at")
    .limit(filter.limit ?? 20);
  if (!filter.includeCaseItems) query = query.is("case_study_id", null);
  if (filter.types?.length) query = query.in("type", filter.types);
  if (filter.excludeIds?.length) query = query.not("id", "in", `(${filter.excludeIds.join(",")})`);

  const { data, error } = await query;
  if (error) fail("getLiveQuestionsByCategory", error);
  return parseRows(data ?? []);
}

/** One live question by id, or null if missing / not live / invalid. */
export async function getLiveQuestion(supabase: Client, questionId: string): Promise<Question | null> {
  const { data, error } = await supabase
    .from("questions")
    .select("*")
    .eq("id", questionId)
    .eq("status", "live")
    .maybeSingle();
  if (error) fail("getLiveQuestion", error);
  return data ? (parseRows([data])[0] ?? null) : null;
}

/** A case study plus its live questions ordered by case_position. */
export async function getCaseStudy(
  supabase: Client,
  caseStudyId: string,
): Promise<{ caseStudy: CaseStudyRow; questions: Question[] } | null> {
  const [caseRes, questionsRes] = await Promise.all([
    supabase.from("case_studies").select("*").eq("id", caseStudyId).maybeSingle(),
    supabase
      .from("questions")
      .select("*")
      .eq("case_study_id", caseStudyId)
      .eq("status", "live")
      .order("case_position"),
  ]);
  if (caseRes.error) fail("getCaseStudy", caseRes.error);
  if (questionsRes.error) fail("getCaseStudy", questionsRes.error);
  if (!caseRes.data) return null;
  return { caseStudy: caseRes.data, questions: parseRows(questionsRes.data ?? []) };
}

function parseRows(rows: Database["public"]["Tables"]["questions"]["Row"][]): Question[] {
  const out: Question[] = [];
  for (const row of rows) {
    const parsed = safeParseQuestion(row);
    if (parsed.ok) out.push(parsed.question);
    else console.error(`[exam] skipping invalid question ${row.id}: ${parsed.error}`);
  }
  return out;
}

// ============================================================================
// Attempts + mastery
// ============================================================================

export type RecordAttemptInput = {
  userId: string;
  question: Question;
  response: QuestionResponse;
  sessionId?: string | null;
  timeMs?: number | null;
};

/**
 * Scores `response` server-side with scoreResponse() and inserts an attempts row.
 * Validate untrusted input with parseResponse() (./schemas) before calling.
 */
export async function recordAttempt(
  supabase: Client,
  input: RecordAttemptInput,
): Promise<{ attempt: AttemptRow; score: ScoreResult }> {
  const score = scoreResponse(input.question, input.response);
  const { data, error } = await supabase
    .from("attempts")
    .insert({
      user_id: input.userId,
      question_id: input.question.id,
      session_id: input.sessionId ?? null,
      response: input.response,
      correct: score.correct,
      partial_score: score.partialScore,
      time_ms: input.timeMs == null ? null : Math.max(0, Math.round(input.timeMs)),
    })
    .select("*")
    .single();
  if (error) fail("recordAttempt", error);
  return { attempt: data, score };
}

/**
 * Questions answered in a diagnostic or simulation that is still open. Their answers stay
 * hidden until the session is finished, so mistake review has to leave them out.
 */
export async function getWithheldQuestionIds(supabase: Client, userId: string): Promise<string[]> {
  const { data: open, error } = await supabase
    .from("exam_sessions")
    .select("id")
    .eq("user_id", userId)
    .in("mode", ["diagnostic", "simulation"])
    .is("finished_at", null);
  if (error) fail("getWithheldQuestionIds", error);
  if (!open || open.length === 0) return [];
  const { data, error: attemptsError } = await supabase
    .from("attempts")
    .select("question_id")
    .eq("user_id", userId)
    .in("session_id", open.map((s) => s.id));
  if (attemptsError) fail("getWithheldQuestionIds", attemptsError);
  return [...new Set((data ?? []).map((a) => a.question_id))];
}

export async function getCategoryMastery(
  supabase: Client,
  userId: string,
): Promise<CategoryMasteryRow[]> {
  const { data, error } = await supabase
    .from("category_mastery")
    .select("*")
    .eq("user_id", userId);
  if (error) fail("getCategoryMastery", error);
  return data ?? [];
}

export type UpsertMasteryInput = {
  userId: string;
  categoryId: string;
  ability: number;
  uncertainty: number;
  attemptsCount: number;
};

/** Writes the caller-computed mastery estimate for one (user, category). */
export async function upsertCategoryMastery(
  supabase: Client,
  input: UpsertMasteryInput,
): Promise<CategoryMasteryRow> {
  const { data, error } = await supabase
    .from("category_mastery")
    .upsert(
      {
        user_id: input.userId,
        category_id: input.categoryId,
        ability: input.ability,
        uncertainty: input.uncertainty,
        attempts_count: input.attemptsCount,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,category_id" },
    )
    .select("*")
    .single();
  if (error) fail("upsertCategoryMastery", error);
  return data;
}

// ============================================================================
// Exam profile (onboarding)
// ============================================================================

export async function getExamProfile(
  supabase: Client,
  userId: string,
): Promise<ExamProfileRow | null> {
  const { data, error } = await supabase
    .from("exam_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) fail("getExamProfile", error);
  return data;
}

export type ExamProfileInput = {
  userId: string;
  examId: string;
  /** "YYYY-MM-DD" or null if unknown */
  examDate?: string | null;
  minutesPerDay?: number | null;
  /** ISO 3166-1 alpha-2; normalized to upper case */
  countryCode?: string | null;
};

/** Creates or updates the user's exam profile. Omitted optional fields are left unchanged on update. */
export async function setExamProfile(
  supabase: Client,
  input: ExamProfileInput,
): Promise<ExamProfileRow> {
  const row: Database["public"]["Tables"]["exam_profiles"]["Insert"] = {
    user_id: input.userId,
    exam_id: input.examId,
  };
  if (input.examDate !== undefined) row.exam_date = input.examDate;
  if (input.minutesPerDay !== undefined) row.minutes_per_day = input.minutesPerDay;
  if (input.countryCode !== undefined)
    row.country_code = input.countryCode ? input.countryCode.trim().toUpperCase() : null;

  const { data, error } = await supabase
    .from("exam_profiles")
    .upsert(row, { onConflict: "user_id" })
    .select("*")
    .single();
  if (error) fail("setExamProfile", error);
  return data;
}

// ============================================================================
// Entitlements
// ============================================================================

/**
 * The user's currently active entitlement (starts_at <= now < ends_at, or open-ended),
 * preferring the one that lasts longest. null means the user is on the free plan.
 */
export async function getActiveEntitlement(
  supabase: Client,
  userId: string,
  now: Date = new Date(),
): Promise<EntitlementRow | null> {
  const iso = now.toISOString();
  const { data, error } = await supabase
    .from("entitlements")
    .select("*")
    .eq("user_id", userId)
    .lte("starts_at", iso)
    .or(`ends_at.is.null,ends_at.gt.${iso}`)
    .order("ends_at", { ascending: false, nullsFirst: true })
    .limit(1)
    .maybeSingle();
  if (error) fail("getActiveEntitlement", error);
  return data;
}

/** Convenience: the plan the user currently has ("free" when no active entitlement). */
export async function getCurrentPlan(supabase: Client, userId: string): Promise<PlanTier> {
  return (await getActiveEntitlement(supabase, userId))?.plan ?? "free";
}

// ============================================================================
// Waitlist (works with an anonymous client)
// ============================================================================

export type WaitlistInput = {
  email: string;
  countryCode?: string | null;
  /** "YYYY-MM-DD" */
  examDate?: string | null;
  /** e.g. "landing", "pricing", utm campaign */
  source?: string | null;
};

export type WaitlistResult =
  | { ok: true; alreadyJoined: boolean }
  | { ok: false; error: "invalid_email" | "invalid_country" | "unknown" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Adds an email to the waitlist. Duplicate emails succeed with alreadyJoined=true.
 * Never throws for expected failures; returns { ok: false } instead.
 */
export async function insertWaitlist(
  supabase: Client,
  input: WaitlistInput,
): Promise<WaitlistResult> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "invalid_email" };
  const country = input.countryCode ? input.countryCode.trim().toUpperCase() : null;
  if (country && !/^[A-Z]{2}$/.test(country)) return { ok: false, error: "invalid_country" };

  // No .select(): waitlist has no SELECT policy, so RETURNING would be rejected.
  const { error } = await supabase.from("waitlist").insert({
    email,
    country_code: country,
    exam_date: input.examDate ?? null,
    source: input.source ?? null,
  });
  if (!error) return { ok: true, alreadyJoined: false };
  if (error.code === "23505") return { ok: true, alreadyJoined: true };
  console.error(`[exam] insertWaitlist failed: ${error.message}`);
  return { ok: false, error: "unknown" };
}
