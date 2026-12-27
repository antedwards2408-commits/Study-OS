import { EnglishOnly } from "@/components/exam/help-language";
import { InterviewRunner } from "@/components/interview/interview-runner";
import { readWithFullAccess } from "@/lib/billing/gate";
import { READING, WRITING } from "@/lib/exam/english-test";
import { getActiveTest } from "@/lib/exam/queries";
import { fullSpeakingPlan, pick, speakingPlan } from "@/lib/interview/script";
import { interviewScoresSchema } from "@/lib/interview/scores";
import type { InterviewPlan } from "@/lib/interview/state";
import { pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Mock interview");

export default async function RunInterviewPage() {
  const {
    user,
    data: [test, { data: last }],
  } = await readWithFullAccess((user, supabase) =>
    Promise.all([
      getActiveTest(supabase, user.id),
      supabase
        .from("mock_interviews")
        .select("scores")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]),
  );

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
      {/* Across the desk from the officer. */}
      <div className="wood flex flex-1 flex-col">
        <InterviewRunner
          storageKey={`interview:${user.id}`}
          userId={user.id}
          plans={{ short: plan(false), full: plan(true) }}
          previous={previous.data ?? null}
        />
      </div>
    </EnglishOnly>
  );
}
