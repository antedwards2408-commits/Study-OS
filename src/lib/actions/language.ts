"use server";

import { cookies } from "next/headers";
import { saveLearnerSettings } from "@/lib/actions/learner";
import { isLang } from "@/lib/i18n/languages";
import { LANG_COOKIE } from "@/lib/i18n/translate";

/** Shows the whole site in the language picked in the menu. */
export async function switchLanguage(form: FormData): Promise<void> {
  const lang = form.get("lang");
  if (!isLang(lang)) return;
  // The new cookie also makes Next send the page again in the new language.
  (await cookies()).set(LANG_COOKIE, lang, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  // The official USCIS text next to a question exists in Spanish only.
  // Does nothing for visitors. If it fails, the page still changes.
  await saveLearnerSettings({ language: lang === "es" ? "es" : "en" });
}
