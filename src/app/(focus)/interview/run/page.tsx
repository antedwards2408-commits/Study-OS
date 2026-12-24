import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EnglishOnly } from "@/components/exam/help-language";
import { InterviewRunner } from "@/components/interview/interview-runner";
import { getAccess } from "@/lib/billing/access";
import { READING, TRIES, WRITING } from "@/lib/exam/english-test";
import { getActiveTest } from "@/lib/exam/queries";
import { pick, speakingPlan } from "@/lib/interview/script";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const metadata: Metadata = { title: "Mock interview - StudyOS" };

export default async function RunInterviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in?next=/interview");
  const supabase = await createClient();
  const [test, access] = await Promise.all([getActiveTest(supabase, user.id), getAccess(supabase, user.id)]);
  if (!access.isPaid) redirect("/interview");

  return (
    <EnglishOnly>
      <InterviewRunner
        storageKey={`interview:${user.id}`}
        plan={{
          id: crypto.randomUUID(),
          speaking: speakingPlan().map((q) => q.id),
          reading: pick(READING, TRIES),
          writing: pick(WRITING, TRIES),
          rules: { asked: test.asked, need: test.need },
        }}
      />
    </EnglishOnly>
  );
}
