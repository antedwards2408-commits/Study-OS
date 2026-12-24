import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { DAILY_AI_LIMIT, FREE_DAILY_AI_LIMIT } from "@/lib/ai/limit";
import { getPaidWindow } from "@/lib/billing/access";
import { getLearnerSettings } from "@/lib/learner/settings";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { ChatPanel, type ChatPanelMessage } from "@/components/tutor/chat-panel";

export const metadata: Metadata = {
  title: "Tutor - StudyOS",
};

const SUGGESTIONS = {
  en: {
    free: ["How does the test work?", "Explain the three branches of government", "How can I remember the dates?"],
    paid: ["Explain the questions I missed", "Quiz me on my weakest topic", "What should I study today?"],
  },
  es: {
    free: ["¿Cómo funciona el examen?", "Explícame los tres poderes del gobierno", "¿Cómo puedo recordar las fechas?"],
    paid: ["Explícame las preguntas que fallé", "Hazme preguntas de mi tema más débil", "¿Qué debo estudiar hoy?"],
  },
} as const;

/** Older messages stay saved; the page just doesn't load them. */
const MESSAGES_SHOWN = 100;

export default async function TutorPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
  const [{ isPaid }, { language }] = await Promise.all([getPaidWindow(supabase, user.id), getLearnerSettings()]);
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
        suggestions={SUGGESTIONS[language][isPaid ? "paid" : "free"]}
        plan={
          isPaid ? (
            <>It knows your weak topics and missed questions. Up to {DAILY_AI_LIMIT} messages a day.</>
          ) : (
            <>
              Free plan: {FREE_DAILY_AI_LIMIT} messages a day.{" "}
              <Link href="/pricing" className="text-brand-text underline underline-offset-2">
                Full access
              </Link>{" "}
              adds a tutor that knows your weak topics and missed questions.
            </>
          )
        }
      />
    </div>
  );
}
