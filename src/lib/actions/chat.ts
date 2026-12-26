"use server";

import { createClient } from "@/lib/supabase/server";
import { askTutor, type TutorMessage } from "@/lib/ai/tutor";
import { AIError } from "@/lib/ai/groq";
import { takeAiUse } from "@/lib/ai/limit";
import { lookUp } from "@/lib/ai/uscis/lookup";
import { splitSources, withSources } from "@/lib/ai/uscis/sources";
import { tutorContext } from "@/lib/ai/tutor-context";
import { getPaidWindow } from "@/lib/billing/access";
import { getActiveTest } from "@/lib/exam/queries";
import { getT } from "@/lib/i18n/server";

const MAX_HISTORY = 12;
const MAX_QUESTION_CHARS = 4000;

export type SendChatMessageResult = { answer: string } | { error: string; /** Full access would help. */ upgrade?: boolean };

/**
 * Asks the tutor and saves the question and its answer to
 * `chat_messages`. Tutor messages have no course; rows with a `course_id` are
 * from the retired coursework chats and are left alone.
 */
export async function sendChatMessage(question: string): Promise<SendChatMessageResult> {
  const trimmed = typeof question === "string" ? question.trim() : "";
  if (!trimmed) {
    return { error: "Ask something first." };
  }
  if (trimmed.length > MAX_QUESTION_CHARS) {
    return { error: (await getT())("That question is too long. Keep it under {max} characters.", { max: MAX_QUESTION_CHARS }) };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "You need to be signed in to chat." };
  }
  const reading = supabase
    .from("chat_messages")
    .select("role, content")
    .eq("user_id", user.id)
    .is("course_id", null)
    .order("created_at", { ascending: false })
    // A question and its answer share a timestamp; "assistant" sorts after "user".
    .order("role", { ascending: false })
    // Only recent turns: resending an ever-growing transcript blows through
    // the free AI tier's per-minute token limit on long conversations.
    .limit(MAX_HISTORY);
  const [paid, { data: historyRows }, test] = await Promise.all([
    getPaidWindow(supabase, user.id).catch((err) => {
      console.error("[chat] access failed", err);
      return null;
    }),
    reading,
    getActiveTest(supabase, user.id).catch(() => null),
  ]);
  // A failed lookup stops here too: the tutor is only for people who paid.
  if (!paid || !test) return { error: "Something went wrong - please try again." };
  if (!paid.isPaid) return { error: "The tutor comes with full access.", upgrade: true };

  const history: TutorMessage[] = (historyRows ?? []).reverse().map((row) => ({
    role: row.role,
    // Without the pages under it, or the AI starts to write such a list itself.
    content: splitSources(row.content).text.slice(0, MAX_QUESTION_CHARS),
  }));

  let answer: string;
  try {
    await takeAiUse(supabase);
    // The last question gives a follow-up such as "why?" something to match on.
    const last = history.findLast((m) => m.role === "user")?.content ?? "";
    const about = trimmed.split(/\s+/).length < 6 ? `${trimmed} ${last}` : trimmed;
    const uscis = await lookUp(trimmed, last);
    const context = await tutorContext(supabase, user.id, test, about, uscis);
    answer = withSources(
      await askTutor({ history, question: trimmed, context }),
      uscis.passages,
      (await getT())("Official sources:"),
    );
  } catch (err) {
    console.error("[chat] askTutor failed", err);
    return {
      error:
        err instanceof AIError
          ? err.message
          : "The AI tutor couldn't answer that - please try again.",
    };
  }

  // The learner still gets the answer if saving fails, e.g. before migration 0007 has run.
  const { error } = await supabase.from("chat_messages").insert([
    { user_id: user.id, course_id: null, role: "user", content: trimmed },
    { user_id: user.id, course_id: null, role: "assistant", content: answer },
  ]);
  if (error) console.error("[chat] saving failed", error.message);

  return { answer };
}
