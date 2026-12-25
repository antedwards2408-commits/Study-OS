import { DAILY_AI_LIMIT } from "@/lib/ai/limit";
import { requireFullAccess } from "@/lib/billing/gate";
import { getLearnerSettings } from "@/lib/learner/settings";
import { createClient } from "@/lib/supabase/server";
import { ChatPanel, type ChatPanelMessage } from "@/components/tutor/chat-panel";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Tutor");

const SUGGESTIONS = {
  en: ["Explain the questions I missed", "Quiz me on my weakest topic", "What should I study today?"],
  es: ["Explícame las preguntas que fallé", "Hazme preguntas de mi tema más débil", "¿Qué debo estudiar hoy?"],
} as const;

/** Older messages stay saved; the page just doesn't load them. */
const MESSAGES_SHOWN = 100;

export default async function TutorPage() {
  const t = await getT();
  const user = await requireFullAccess();

  const supabase = await createClient();
  const { language } = await getLearnerSettings();
  const { data, error } = await supabase
    .from("chat_messages")
    .select("id, role, content")
    .eq("user_id", user.id)
    .is("course_id", null)
    .order("created_at", { ascending: false })
    // A question and its answer share a timestamp; "assistant" sorts after "user".
    .order("role", { ascending: false })
    .limit(MESSAGES_SHOWN);
  if (error) console.error("[tutor] history failed", error.message);

  const messages: ChatPanelMessage[] = (data ?? []).reverse();

  return (
    // Fills the screen between the top bar and the page's bottom padding.
    <div className="h-[calc(100dvh-12rem)] min-h-96 max-w-[720px] md:h-[calc(100dvh-12.5rem)] lg:h-[calc(100dvh-9.5rem)]">
      <ChatPanel
        initialMessages={messages}
        suggestions={SUGGESTIONS[t.lang === "es" ? "es" : language]}
        plan={<>{t("It knows your weak topics and missed questions. Up to {DAILY_AI_LIMIT} messages a day.", { DAILY_AI_LIMIT })}</>}
      />
    </div>
  );
}
