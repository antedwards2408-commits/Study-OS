import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { homeState, type HomeState } from "@/lib/gov/states";

export type HelpLanguage = "en" | "es";

export type LearnerSettings = {
  state: HomeState | null;
  language: HelpLanguage;
  emailReminders: boolean;
};

const DEFAULTS: LearnerSettings = { state: null, language: "en", emailReminders: false };

/** The signed-in learner's choices. Defaults when there are none, or before migration 0010 has run. */
export const getLearnerSettings = cache(async (): Promise<LearnerSettings> => {
  const user = await getSessionUser();
  if (!user) return DEFAULTS;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learner_settings")
    .select("home_state, language, email_reminders")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) console.error("[settings] read failed", error.message);
  if (!data) return DEFAULTS;
  return { state: homeState(data.home_state), language: data.language, emailReminders: data.email_reminders };
});
