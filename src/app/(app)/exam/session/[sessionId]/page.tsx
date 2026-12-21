import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SessionRunner } from "@/components/exam/session-runner";

export default async function ExamSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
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
    <div className="mx-auto w-full max-w-6xl">
      <SessionRunner sessionId={session.id} mode={session.mode} startedAt={session.started_at} />
    </div>
  );
}
