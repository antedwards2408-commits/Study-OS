import { DAILY_AI_LIMIT } from "@/lib/ai/limit";
import { readWithFullAccess } from "@/lib/billing/gate";
import { ChatPanel, type ChatPanelMessage } from "@/components/tutor/chat-panel";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Tutor");

/** Older messages stay saved; the page just doesn't load them. */
const MESSAGES_SHOWN = 100;

export default async function TutorPage({ searchParams }: { searchParams: Promise<{ about?: string | string[] }> }) {
  const [t, params] = await Promise.all([getT(), searchParams]);
  // From "Ask the tutor" next to a question. It only fills the box; the learner sends it.
  const about = typeof params.about === "string" ? params.about.trim().slice(0, 300) : "";
  const {
    data: { data, error },
  } = await readWithFullAccess(
    async (user, supabase) =>
      await supabase
        .from("chat_messages")
        .select("id, role, content")
        .eq("user_id", user.id)
        .is("course_id", null)
        .order("created_at", { ascending: false })
        // A question and its answer share a timestamp; "assistant" sorts after "user".
        .order("role", { ascending: false })
        .limit(MESSAGES_SHOWN),
  );
  if (error) console.error("[tutor] history failed", error.message);

  const messages: ChatPanelMessage[] = (data ?? []).reverse();

  return (
    // Fills the screen between the top bar and the page's bottom padding.
    <div className="h-[calc(100dvh-12rem)] min-h-96 max-w-[720px] md:h-[calc(100dvh-12.5rem)] lg:h-[calc(100dvh-9.5rem)]">
      <ChatPanel
        initialMessages={messages}
        suggestions={[
          t("How long can I travel outside the United States?"),
          t("Explain the questions I missed"),
          t("Quiz me on my weakest topic"),
          t("What should I study today?"),
        ]}
        draft={about ? t("Explain this question to me in easy words: {question}", { question: about }) : ""}
        plan={<>{t("It knows your weak topics and missed questions. Up to {DAILY_AI_LIMIT} messages a day.", { DAILY_AI_LIMIT })} {t("For Form N-400 it looks in the official USCIS texts.")}</>}
      />
    </div>
  );
}
