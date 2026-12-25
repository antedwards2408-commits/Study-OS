import Link from "next/link";
import { SessionIntro } from "@/components/exam/session-intro";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RowList, Section } from "@/components/ui/list";
import { InterviewProgress } from "@/components/interview/progress";
import { requireFullAccess } from "@/lib/billing/gate";
import { CIVICS_RULES, PARTS, PART_NAMES, interviewScoresSchema, passedAll, passedParts } from "@/lib/interview/scores";
import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { createClient } from "@/lib/supabase/server";
import { timeAgo } from "@/lib/time";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Mock interview");

const SHOWN = 10;

export default async function InterviewPage() {
  const t = await getT();
  const user = await requireFullAccess();
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("mock_interviews")
    .select("id, scores, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(SHOWN);
  // The table arrives with migration 0010; the interview itself works without it.
  if (error) console.error("[interview] history failed", error.message);
  const past = (rows ?? []).flatMap((r) => {
    const scores = interviewScoresSchema.safeParse(r.scores);
    return scores.success ? [{ id: r.id, at: r.created_at, scores: scores.data }] : [];
  });

  return (
    <div className="flex flex-col gap-12">
      <SessionIntro
        title={t("Mock interview")}
        lead={t("An AI officer talks to you, listens to your answers and scores each part. Choose 5 minutes or the full length.")}
        facts={[
          {
            term: PART_NAMES.speaking,
            detail: "Questions about you, your Form N-400 and the words on it. Three in the short one, 15 with the oath in the full one.",
          },
          { term: PART_NAMES.reading, detail: "Read a sentence on the screen out loud. Full length gives you three tries, like USCIS." },
          { term: PART_NAMES.writing, detail: "Type a sentence the officer says. Also three tries at full length." },
          {
            term: PART_NAMES.civics,
            detail: t(
              "{asked} official questions in the short one, {need} right to pass. Full length has the real rules: up to {asked2025} questions and {need2025} right for the 2025 test, up to {asked2008} and {need2008} for the 2008 test.",
              {
                asked: CIVICS_RULES.asked,
                need: CIVICS_RULES.need,
                asked2025: CIVICS_2025.asked,
                need2025: CIVICS_2025.need,
                asked2008: CIVICS_2008.asked,
                need2008: CIVICS_2008.need,
              },
            ),
          },
          {
            term: "Your privacy",
            detail:
              "Your recordings go to our AI service (Groq) to be written down and checked. We don't save them, or what you say about yourself. You can use made-up details.",
          },
        ]}
        actions={<LinkButton href="/interview/run">{t("Start the interview")}</LinkButton>}
      />

      {past.length > 1 && (
        <Section title={t("Your progress")} className="max-w-[720px]">
          <InterviewProgress history={past.map((p) => p.scores).reverse()} />
        </Section>
      )}

      {past.length > 0 && (
        <Section title={t("Your interviews")} className="max-w-[720px]">
          <RowList>
            {past.map(({ id, at, scores }) => {
              const parts = passedParts(scores);
              const all = passedAll(scores);
              const failed = PARTS.filter((p) => !parts[p]).map((p) => t(PART_NAMES[p]).toLowerCase());
              return (
                <li key={id} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="text-body font-medium text-foreground">
                      {t.rich("Civics {civics}, your form {form}", {
                        civics: (
                          <span className="font-mono tabular-nums">
                            {t("{correct} of {total}", { correct: scores.civics.correct, total: scores.civics.asked })}
                          </span>
                        ),
                        form: (
                          <span className="font-mono tabular-nums">
                            {t("{correct} of {total}", { correct: scores.speaking.clear, total: scores.speaking.asked })}
                          </span>
                        ),
                      })}
                    </p>
                    <p className="mt-1 text-small text-muted">
                      {scores.full ? t("Full length") : t("Short")}, {timeAgo(at, t)}
                      {all ? "" : t(". Practice more: {value}", { value: failed.join(", ") })}
                    </p>
                  </div>
                  <Badge tone={all ? "success" : "danger"}>
                    {all ? t("All parts passed") : t("{value} of 4 passed", { value: 4 - failed.length })}
                  </Badge>
                </li>
              );
            })}
          </RowList>
        </Section>
      )}

      <p className="max-w-prose text-small text-muted">
        {t.rich("The questions are from USCIS: the interview video, Form N-400, the vocabulary self-test and the civics lists. On the real interview the officer has your file and may ask more about your case. If you are 65 or older and have been a permanent resident for 20 years, your civics test is shorter: practice it under {link}. This is practice, not USCIS and not legal advice.", {
          link: <Link href="/practice-tests" className="text-brand-text underline underline-offset-4">
          {t("Practice tests")}
        </Link>,
        })}
      </p>
    </div>
  );
}
