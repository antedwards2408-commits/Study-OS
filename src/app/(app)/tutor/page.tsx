import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { ChatPanel, type ChatPanelMessage } from "@/components/tutor/chat-panel";

export const metadata: Metadata = {
  title: "Tutor - StudyOS",
};

/** Older messages stay saved; the page just doesn't load them. */
const MESSAGES_SHOWN = 100;

export default async function TutorPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const supabase = await createClient();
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
      <ChatPanel initialMessages={messages} />
    </div>
  );
}
