import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { AIError } from "./groq";

/** AI requests one person can make per UTC day, across every AI feature. */
export const DAILY_AI_LIMIT = 40;

/** Counts one AI request, or throws an AIError when today's allowance is used up. */
export async function takeAiUse(supabase: SupabaseClient<Database>): Promise<void> {
  const { data: allowed, error } = await supabase.rpc("take_ai_use", { p_limit: DAILY_AI_LIMIT });
  if (error) {
    console.error("[ai] usage check failed", error.message);
    // The function arrives with migration 0006; AI keeps working until that has run.
    if (error.code === "PGRST202") return;
    throw new AIError("The AI service had a problem - please try again.");
  }
  if (!allowed) {
    throw new AIError(
      `You've used all ${DAILY_AI_LIMIT} of today's AI requests. You get more at midnight UTC.`,
    );
  }
}
