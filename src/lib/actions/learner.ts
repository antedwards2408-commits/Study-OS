"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { homeState } from "@/lib/gov/states";

const schema = z.object({
  state: z
    .string()
    .refine((code) => homeState(code) !== null)
    .nullable()
    .optional(),
  language: z.enum(["en", "es"]).optional(),
  emailReminders: z.boolean().optional(),
});

export type SaveLearnerResult = { ok: true } | { ok: false; error: string };

/** Saves the choices that are given and leaves the others alone. */
export async function saveLearnerSettings(input: z.input<typeof schema>): Promise<SaveLearnerResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick one from the list." };
  const { state, language, emailReminders } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "You're signed out. Sign in again and retry." };

  const { error } = await supabase.from("learner_settings").upsert(
    {
      user_id: user.id,
      ...(state !== undefined && { home_state: state }),
      ...(language !== undefined && { language }),
      ...(emailReminders !== undefined && { email_reminders: emailReminders }),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("[settings] save failed", error.message);
    return { ok: false, error: "That didn't save. Try again." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
