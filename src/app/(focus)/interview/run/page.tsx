import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EnglishOnly } from "@/components/exam/help-language";
import { InterviewRunner } from "@/components/interview/interview-runner";
import { getAccess } from "@/lib/billing/access";
import { READING, WRITING } from "@/lib/exam/english-test";
import { getActiveTest } from "@/lib/exam/queries";
import { fullSpeakingPlan, pick, speakingPlan } from "@/lib/interview/script";
import { interviewScoresSchema } from "@/lib/interview/scores";
import type { InterviewPlan } from "@/lib/interview/state";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const metadata: Metadata = { title: "Mock interview - StudyOS" };

export default async function RunInterviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=/interview");
  const supabase = await createClient();
  const [test, access, { data: last }] = await Promise.all([
    getActiveTest(supabase, user.id),
    getAccess(supabase, user.id),
    supabase
      .from("mock_interviews")
      .select("scores")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!access.isPaid) redirect("/interview");

  const previous = interviewScoresSchema.safeParse(last?.scores);
  const plan = (full: boolean): InterviewPlan => ({
    id: crypto.randomUUID(),
    full,
    speaking: (full ? fullSpeakingPlan() : speakingPlan()).map((q) => q.id),
    reading: pick(READING, full ? 3 : 1),
    writing: pick(WRITING, full ? 3 : 1),
    test: test.version,
  });

  return (
    <EnglishOnly>
      <InterviewRunner
        storageKey={`interview:${user.id}`}
        plans={{ short: plan(false), full: plan(true) }}
        previous={previous.data ?? null}
      />
    </EnglishOnly>
  );
}
