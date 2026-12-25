import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SessionIntro } from "@/components/exam/session-intro";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RowList, Section } from "@/components/ui/list";
import { InterviewProgress } from "@/components/interview/progress";
import { getAccess } from "@/lib/billing/access";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_RULES, PARTS, PART_NAMES, interviewScoresSchema, passedAll, passedParts } from "@/lib/interview/scores";
import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { timeAgo } from "@/lib/time";

export const metadata: Metadata = { title: "Mock interview - StudyOS" };

const SHOWN = 10;

export default async function InterviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();
  const [access, { data: rows, error }] = await Promise.all([
    getAccess(supabase, user.id),
    supabase
      .from("mock_interviews")
      .select("id, scores, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(SHOWN),
  ]);
  // The table arrives with migration 0010; the interview itself works without it.
  if (error) console.error("[interview] history failed", error.message);
  const past = (rows ?? []).flatMap((r) => {
    const scores = interviewScoresSchema.safeParse(r.scores);
    return scores.success ? [{ id: r.id, at: r.created_at, scores: scores.data }] : [];
  });

  return (
    <div className="flex flex-col gap-12">
      <SessionIntro
        title="Mock interview"
        lead="An AI officer talks to you, listens to your answers and scores each part. Choose 5 minutes or the full length."
        facts={[
          {
            term: PART_NAMES.speaking,
            detail: "Questions about you, your Form N-400 and the words on it. Three in the short one, 15 with the oath in the full one.",
          },
          { term: PART_NAMES.reading, detail: "Read a sentence on the screen out loud. Full length gives you three tries, like USCIS." },
          { term: PART_NAMES.writing, detail: "Type a sentence the officer says. Also three tries at full length." },
          {
            term: PART_NAMES.civics,
            detail: `${CIVICS_RULES.asked} official questions in the short one, ${CIVICS_RULES.need} right to pass. Full length has the real rules: up to ${CIVICS_2025.asked} questions and ${CIVICS_2025.need} right for the 2025 test, up to ${CIVICS_2008.asked} and ${CIVICS_2008.need} for the 2008 test.`,
          },
          {
            term: "Your privacy",
            detail:
              "Your recordings go to our AI service (Groq) to be written down and checked. We don't save them, or what you say about yourself. You can use made-up details.",
          },
        ]}
        notice={
          access.isPaid ? undefined : (
            <p>
              The mock interview comes with full access: ${FULL_ACCESS.usd} once, no subscription. Reading and writing
              practice is free to try.
            </p>
          )
        }
        actions={
          access.isPaid ? (
            <LinkButton href="/interview/run">Start the interview</LinkButton>
          ) : (
            <>
              <LinkButton href="/pricing">Get full access</LinkButton>
              <LinkButton href="/english" variant="secondary">
                Try reading and writing
              </LinkButton>
            </>
          )
        }
      />

      {past.length > 1 && (
        <Section title="Your progress" className="max-w-[720px]">
          <InterviewProgress history={past.map((p) => p.scores).reverse()} />
        </Section>
      )}

      {past.length > 0 && (
        <Section title="Your interviews" className="max-w-[720px]">
          <RowList>
            {past.map(({ id, at, scores }) => {
              const parts = passedParts(scores);
              const all = passedAll(scores);
              const failed = PARTS.filter((p) => !parts[p]).map((p) => PART_NAMES[p].toLowerCase());
              return (
                <li key={id} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="text-body font-medium text-foreground">
                      Civics{" "}
                      <span className="font-mono tabular-nums">
                        {scores.civics.correct} of {scores.civics.asked}
                      </span>
                      , your form{" "}
                      <span className="font-mono tabular-nums">
                        {scores.speaking.clear} of {scores.speaking.asked}
                      </span>
                    </p>
                    <p className="mt-1 text-small text-muted">
                      {scores.full ? "Full length" : "Short"}, {timeAgo(at)}
                      {all ? "" : `. Practice more: ${failed.join(", ")}`}
                    </p>
                  </div>
                  <Badge tone={all ? "success" : "danger"}>
                    {all ? "All parts passed" : `${4 - failed.length} of 4 passed`}
                  </Badge>
                </li>
              );
            })}
          </RowList>
        </Section>
      )}

      <p className="max-w-prose text-small text-muted">
        The questions are from USCIS: the interview video, Form N-400, the vocabulary self-test and the civics lists.
        On the real interview the officer has your file and may ask more about your case. If you are 65 or older
        and have been a permanent resident for 20 years, your civics test is shorter: practice it under{" "}
        <Link href="/practice-exams" className="text-brand-text underline underline-offset-4">
          Practice exams
        </Link>
        . This is practice, not USCIS and not legal advice.
      </p>
    </div>
  );
}
