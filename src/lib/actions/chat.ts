"use server";

import { createClient } from "@/lib/supabase/server";
import { askTutor, type TutorMessage } from "@/lib/ai/tutor";
import { AIError } from "@/lib/ai/groq";
import { takeAiUse } from "@/lib/ai/limit";

const MAX_HISTORY = 12;
const MAX_QUESTION_CHARS = 4000;

export type SendChatMessageResult = { answer: string } | { error: string };

/**
 * Asks the NCLEX-RN tutor and saves the question and its answer to
 * `chat_messages`. Tutor messages have no course; rows with a `course_id` are
 * from the retired coursework chats and are left alone.
 */
export async function sendChatMessage(question: string): Promise<SendChatMessageResult> {
  const trimmed = typeof question === "string" ? question.trim() : "";
  if (!trimmed) {
    return { error: "Ask something first." };
  }
  if (trimmed.length > MAX_QUESTION_CHARS) {
    return { error: `That question is too long. Keep it under ${MAX_QUESTION_CHARS} characters.` };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "You need to be signed in to chat." };
  }

  const { data: historyRows } = await supabase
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
  const history: TutorMessage[] = (historyRows ?? []).reverse().map((row) => ({
    role: row.role,
    content: row.content.slice(0, MAX_QUESTION_CHARS),
  }));

  let answer: string;
  try {
    await takeAiUse(supabase);
    answer = await askTutor({ history, question: trimmed });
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
