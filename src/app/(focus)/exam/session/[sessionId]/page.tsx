import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { SessionRunner } from "@/components/exam/session-runner";

export default async function ExamSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const { data: session } = await supabase
    .from("exam_sessions")
    .select("id, mode, started_at, finished_at")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!session) notFound();
  if (session.finished_at) redirect(`/exam/sessions/${session.id}/results`);

  return (
    <SessionRunner sessionId={session.id} mode={session.mode} startedAt={session.started_at} />
  );
}
