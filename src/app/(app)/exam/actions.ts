"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { trustedClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { setExamProfile } from "@/lib/exam/queries";
import { testByVersion, type CivicsVersion } from "@/lib/exam/civics";
import { scheduleReview, type ReviewCard } from "@/lib/exam/fsrs";

// ============================================================================
// saveExamProfile — onboarding + "edit plan settings"
// ============================================================================

export type ExamProfileFormValues = {
  examDate: string;
  minutesPerDay: string;
  version: string;
};

export type SaveExamProfileState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"examDate" | "minutesPerDay" | "version", string>>;
  /** What the user submitted, so the form can re-render it after an error. */
  values?: ExamProfileFormValues;
  /** Increments per submission; the form is keyed on it so defaultValues re-apply. */
  submission?: number;
};

/** Valid IANA zone name (e.g. "Asia/Manila") or null. */
function parseTimeZone(raw: unknown): string | null {
  const tz = typeof raw === "string" ? raw.trim() : "";
  if (!tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const profileSchema = z.object({
  examDate: z
    .union([z.literal(""), z.iso.date({ error: "Enter a valid date." })])
    .transform((v) => (v === "" ? null : v))
    // One day of slack either side for time zones; at most ~2 years out.
    .refine((v) => v === null || v >= todayIso(-1), { error: "Pick a date in the future." })
    .refine((v) => v === null || v <= todayIso(730), { error: "Pick a date within the next two years." }),
  minutesPerDay: z.coerce
    .number({ error: "Enter how many minutes you can study each day." })
    .int({ error: "Use whole minutes." })
    .min(5, { error: "At least 5 minutes a day." })
    .max(600, { error: "At most 600 minutes a day." }),
  version: z.enum(["2025", "2008"], { error: "Choose when you filed." }),
});

export async function saveExamProfile(
  prev: SaveExamProfileState,
  formData: FormData,
): Promise<SaveExamProfileState> {
  const submission = (prev.submission ?? 0) + 1;
  const values: ExamProfileFormValues = {
    examDate: String(formData.get("examDate") ?? "").trim(),
    minutesPerDay: String(formData.get("minutesPerDay") ?? "").trim(),
    version: String(formData.get("version") ?? "").trim(),
  };
  const timeZone = parseTimeZone(formData.get("timeZone"));

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "You must be signed in.", values, submission };

  const parsed = profileSchema.safeParse(values);

  if (!parsed.success) {
    const fieldErrors: SaveExamProfileState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "examDate" || key === "minutesPerDay" || key === "version") && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors,
      values,
      submission,
    };
  }

  try {
    await setExamProfile(supabase, {
      userId: user.id,
      examId: testByVersion(parsed.data.version).examId,
      examDate: parsed.data.examDate,
      minutesPerDay: parsed.data.minutesPerDay,
    });
  } catch (err) {
    console.error(err);
    return {
      status: "error",
      message: "Couldn't save your settings. Please try again.",
      values,
      submission,
    };
  }

  // exam_profiles.time_zone (migration 0004) drives the planner's "today" and
  // days-left maths. Written directly because setExamProfile predates the column.
  // Non-fatal: the plan falls back to UTC if this fails.
  if (timeZone) {
    const { error: tzError } = await supabase
      .from("exam_profiles")
      .update({ time_zone: timeZone, updated_at: new Date().toISOString() })
      .eq("user_id", user.id);
    if (tzError) console.error("saveExamProfile time_zone:", tzError.message);
  }

  revalidatePath("/exam");
  return { status: "success", values, submission };
}

// ============================================================================
// saveTestVersion — 2025 or 2008, on the practice tests page
// ============================================================================

export async function saveTestVersion(version: CivicsVersion): Promise<{ ok: boolean }> {
  const parsed = profileSchema.shape.version.safeParse(version);
  if (!parsed.success) return { ok: false };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false };
  try {
    await setExamProfile(supabase, { userId: user.id, examId: testByVersion(parsed.data).examId });
  } catch (err) {
    console.error(err);
    return { ok: false };
  }
  revalidatePath("/practice-tests");
  return { ok: true };
}

// ============================================================================
// saveTimeZone — background sync of the browser's IANA zone (exam home)
// ============================================================================

export type SaveTimeZoneResult = { ok: true } | { ok: false; error: string };

/**
 * Stores the signed-in user's browser time zone on their exam profile so the
 * planner's "today" and days-left maths match their calendar. Only touches the
 * caller's own row; no-op (ok: false) if they have no profile yet.
 */
export async function saveTimeZone(timeZone: string): Promise<SaveTimeZoneResult> {
  const tz = parseTimeZone(timeZone);
  if (!tz) return { ok: false, error: "Invalid time zone." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  const { data, error } = await supabase
    .from("exam_profiles")
    .update({ time_zone: tz, updated_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .select("user_id");
  if (error) {
    console.error("saveTimeZone:", error.message);
    return { ok: false, error: "Couldn't save your time zone." };
  }
  if (!data || data.length === 0) return { ok: false, error: "No exam profile to update." };

  revalidatePath("/exam");
  return { ok: true };
}

// ============================================================================
// gradeReview — apply FSRS to one review_queue card
// ============================================================================

const gradeSchema = z.object({
  questionId: z.uuid(),
  grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
});

export type GradeReviewResult = { ok: true; dueAt: string } | { ok: false; error: string };

export async function gradeReview(input: {
  questionId: string;
  grade: 1 | 2 | 3 | 4;
}): Promise<GradeReviewResult> {
  const parsed = gradeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid review." };
  const { questionId, grade } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You must be signed in." };

  // Ownership: the card must exist in *this* user's queue (RLS also enforces it).
  const { data: row, error: readError } = await supabase
    .from("review_queue")
    .select("*")
    .eq("user_id", user.id)
    .eq("question_id", questionId)
    .maybeSingle();
  if (readError) {
    console.error("gradeReview read:", readError.message);
    return { ok: false, error: "Couldn't load that review card." };
  }
  if (!row) return { ok: false, error: "That card isn't in your review queue." };

  const now = new Date();
  const card: ReviewCard = {
    stability: row.stability,
    difficulty: row.difficulty,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    lastReviewAt: row.last_review_at ? new Date(row.last_review_at) : null,
    dueAt: new Date(row.due_at),
  };
  const next = scheduleReview(card, grade, now);

  const { error: writeError } = await trustedClient(supabase)
    .from("review_queue")
    .update({
      stability: next.stability,
      difficulty: next.difficulty,
      reps: next.reps,
      lapses: next.lapses,
      state: next.state,
      last_review_at: (next.lastReviewAt ?? now).toISOString(),
      due_at: next.dueAt.toISOString(),
    })
    .eq("user_id", user.id)
    .eq("question_id", questionId);
  if (writeError) {
    console.error("gradeReview write:", writeError.message);
    return { ok: false, error: "Couldn't save your review." };
  }

  revalidatePath("/exam");
  return { ok: true, dueAt: next.dueAt.toISOString() };
}
