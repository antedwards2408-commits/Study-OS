import { redirect } from "next/navigation";
import { EnglishOnly } from "@/components/exam/help-language";
import { FreeInterviewRunner } from "@/components/interview/interview-runner";
import { hasFullAccess } from "@/lib/billing/gate";
import { questionId, type CivicsVersion } from "@/lib/exam/civics";
import { questionsById } from "@/lib/exam/live-questions";
import { freePlan, type FreeCivicsQuestion } from "@/lib/interview/free";
import { usedFreeInterview } from "@/lib/interview/history";
import { FREE_CIVICS } from "@/lib/interview/lines";
import { pageMeta } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const generateMetadata = pageMeta("Free mock interview");

/** One for each account. Everything it needs is loaded here: it never calls the AI. */
export default async function FreeInterviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();
  const [paid, used] = await Promise.all([hasFullAccess(), usedFreeInterview(supabase, user.id)]);
  if (paid) redirect("/interview");

  const ids = (version: CivicsVersion) => FREE_CIVICS[version].map((n) => questionId(version, n));
  const questions = await questionsById([...ids("2025"), ...ids("2008")]);
  const civics = (version: CivicsVersion): FreeCivicsQuestion[] =>
    ids(version).flatMap((id) => {
      const q = questions.get(id);
      return q?.type === "short_answer"
        ? [{ id, stem: q.stem, accepted: q.answer.accepted, need: q.options.need, note: q.answer.note ?? null }]
        : [];
    });

  return (
    <EnglishOnly>
      {/* Across the desk from the officer. */}
      <div className="wood flex flex-1 flex-col">
        <FreeInterviewRunner
          // Not a redirect: saving the scores can load this page again, and the scores have to stay.
          used={used}
          storageKey={`interview:free:${user.id}`}
          plans={{ "2025": freePlan(crypto.randomUUID(), "2025"), "2008": freePlan(crypto.randomUUID(), "2008") }}
          civics={{ "2025": civics("2025"), "2008": civics("2008") }}
        />
      </div>
    </EnglishOnly>
  );
}
