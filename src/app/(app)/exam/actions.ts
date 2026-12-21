"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { setExamProfile } from "@/lib/exam/queries";
import { NCLEX_RN_EXAM_ID } from "@/lib/exam/constants";
import { scheduleReview, type ReviewCard } from "@/lib/exam/fsrs";

// ============================================================================
// saveExamProfile — onboarding + "edit plan settings"
// ============================================================================

export type SaveExamProfileState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"examDate" | "minutesPerDay" | "countryCode", string>>;
};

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
    .min(10, { error: "At least 10 minutes a day." })
    .max(600, { error: "At most 600 minutes a day." }),
  countryCode: z
    .union([z.literal(""), z.string().regex(/^[A-Za-z]{2}$/, { error: "Choose a country." })])
    .transform((v) => (v === "" ? null : v.toUpperCase())),
});

export async function saveExamProfile(
  _prev: SaveExamProfileState,
  formData: FormData,
): Promise<SaveExamProfileState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "error", message: "You must be signed in." };

  const parsed = profileSchema.safeParse({
    examDate: String(formData.get("examDate") ?? "").trim(),
    minutesPerDay: String(formData.get("minutesPerDay") ?? "").trim(),
    countryCode: String(formData.get("countryCode") ?? "").trim(),
  });

  if (!parsed.success) {
    const fieldErrors: SaveExamProfileState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "examDate" || key === "minutesPerDay" || key === "countryCode") && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { status: "error", message: "Please fix the highlighted fields.", fieldErrors };
  }

  try {
    await setExamProfile(supabase, {
      userId: user.id,
      examId: NCLEX_RN_EXAM_ID,
      examDate: parsed.data.examDate,
      minutesPerDay: parsed.data.minutesPerDay,
      countryCode: parsed.data.countryCode,
    });
  } catch (err) {
    console.error(err);
    return { status: "error", message: "Couldn't save your settings. Please try again." };
  }

  revalidatePath("/exam");
  return { status: "success" };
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

  const { error: writeError } = await supabase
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
