import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { trustedClient } from "@/lib/supabase/admin";
import { EnglishOnly } from "@/components/exam/help-language";
import { PracticeExamRunner } from "@/components/exam/practice-exam-runner";
import { SessionRunner } from "@/components/exam/session-runner";
import { hasFullAccess, requireFullAccess } from "@/lib/billing/gate";
import { isFreeTest } from "@/lib/exam/exam-sets";
import { testByExamId } from "@/lib/exam/civics";
import { getOpenPracticeExam } from "@/lib/exam/practice-exams";

export default async function ExamSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const [{ data: session }] = await Promise.all([
    supabase
      .from("exam_sessions")
      .select("id, exam_id, mode, started_at, finished_at")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    // Kept for the checks below. If it fails now it fails there.
    hasFullAccess().catch(() => false),
  ]);

  // Sessions from an exam the app no longer offers stay stored, but can't be opened.
  const test = testByExamId(session?.exam_id);
  if (!session || !test) notFound();
  if (session.finished_at) redirect(`/exam/sessions/${session.id}/results`);

  if (session.mode === "simulation") {
    const exam = await getOpenPracticeExam({ supabase, trusted: trustedClient(supabase), user }, test, session.id);
    if (!isFreeTest(exam.format, exam.number)) await requireFullAccess();
    return (
      <EnglishOnly>
        <PracticeExamRunner exam={exam} />
      </EnglishOnly>
    );
  }

  await requireFullAccess();
  return (
    <SessionRunner sessionId={session.id} mode={session.mode} startedAt={session.started_at} />
  );
}
