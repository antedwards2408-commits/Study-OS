"use server";

import { isWord } from "@/lib/exam/words";
import { createClient } from "@/lib/supabase/server";

/** Remembers whether the learner knows a word. False when it couldn't be saved. */
export async function saveWord(word: string, known: boolean): Promise<boolean> {
  if (typeof word !== "string" || !isWord(word) || typeof known !== "boolean") return false;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  const { error } = await supabase
    .from("word_progress")
    .upsert({ user_id: data.user.id, word, known, updated_at: new Date().toISOString() });
  if (error) console.error("[words] save failed", error.message);
  return !error;
}
