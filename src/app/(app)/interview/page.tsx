import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SessionIntro } from "@/components/exam/session-intro";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RowList, Section } from "@/components/ui/list";
import { getAccess } from "@/lib/billing/access";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_RULES, PARTS, PART_NAMES, interviewScoresSchema, passedAll, passedParts } from "@/lib/interview/scores";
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
        lead="An AI officer talks to you, listens to your answers and scores each part. About 5 minutes."
        facts={[
          {
            term: PART_NAMES.speaking,
            detail: "Three questions: about you, from your Form N-400, and what a word on it means.",
          },
          { term: PART_NAMES.reading, detail: "Read one sentence on the screen out loud." },
          { term: PART_NAMES.writing, detail: "Type one sentence the officer says." },
          {
            term: PART_NAMES.civics,
            detail: `${CIVICS_RULES.asked} official questions from the 2025 or the 2008 list. ${CIVICS_RULES.need} right is a pass, the same share as on the real test.`,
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
                      {timeAgo(at)}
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
        The real interview is longer, and the officer may ask more about your case. This is practice, not USCIS and not
        legal advice.
      </p>
    </div>
  );
}
