import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getLang } from "@/lib/i18n/server";
import { homeState, type HomeState } from "@/lib/gov/states";

export type HelpLanguage = "en" | "es";

export type LearnerSettings = {
  state: HomeState | null;
  language: HelpLanguage;
  emailReminders: boolean;
};

/** Before anything is saved, the language of the emails follows the language they read the site in. */
const defaults = async (): Promise<LearnerSettings> => ({
  state: null,
  language: (await getLang()) === "es" ? "es" : "en",
  emailReminders: false,
});

/** The signed-in learner's choices. Defaults when there are none, or before migration 0010 has run. */
export const getLearnerSettings = cache(async (): Promise<LearnerSettings> => {
  const user = await getSessionUser();
  if (!user) return defaults();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("learner_settings")
    .select("home_state, language, email_reminders")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) console.error("[settings] read failed", error.message);
  if (!data) return defaults();
  return { state: homeState(data.home_state), language: data.language, emailReminders: data.email_reminders };
});
