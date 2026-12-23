import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { ChatPanel, type ChatPanelMessage } from "@/components/tutor/chat-panel";

export default async function CourseTutorPage({ params }: PageProps<"/courses/[courseId]/tutor">) {
  const { courseId } = await params;
  const supabase = await createClient();

  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const { data: course } = await supabase
    .from("courses")
    .select("name")
    .eq("id", courseId)
    .single();
  if (!course) notFound();

  const { data: messageRows } = await supabase
    .from("chat_messages")
    .select("id, role, content")
    .eq("course_id", courseId)
    .is("material_id", null)
    .order("created_at", { ascending: true });

  const initialMessages: ChatPanelMessage[] = (messageRows ?? []).map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
  }));

  return (
    <div className="h-[calc(100dvh-21rem)] min-h-96 max-w-[720px]">
      <ChatPanel
        scope={{ type: "course", courseId }}
        initialMessages={initialMessages}
        title="Tutor"
        emptyHint={`Ask anything about ${course.name}. Answers draw on your materials first.`}
      />
    </div>
  );
}
