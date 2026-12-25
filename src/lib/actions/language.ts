"use server";

import { cookies } from "next/headers";
import { saveLearnerSettings } from "@/lib/actions/learner";
import { LANG_COOKIE, type Lang } from "@/lib/i18n/translate";

/** Shows the whole site in the other language. Signed in, the extra help and the tutor follow. */
export async function switchLanguage(lang: Lang): Promise<void> {
  if (lang !== "en" && lang !== "es") return;
  // The new cookie also makes Next send the page again in the new language.
  (await cookies()).set(LANG_COOKIE, lang, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  // Does nothing for visitors. If it fails, the page still changes.
  await saveLearnerSettings({ language: lang });
}
