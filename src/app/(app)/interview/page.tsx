import { PageTop } from "@/components/ui/page-top";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { SessionIntro } from "@/components/exam/session-intro";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RowLink, RowList, Section } from "@/components/ui/list";
import { InterviewProgress } from "@/components/interview/progress";
import { OwnFormCard } from "@/components/interview/own-form-card";
import { hasFullAccess } from "@/lib/billing/gate";
import { pastInterviews, type PastInterview } from "@/lib/interview/history";
import { CIVICS_RULES, PARTS, PART_NAMES, partResult, passedAll, passedParts } from "@/lib/interview/scores";
import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { timeAgo } from "@/lib/time";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Mock interview");

const SHOWN = 10;

export default async function InterviewPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();
  const [paid, past] = await Promise.all([hasFullAccess(), pastInterviews(supabase, user.id, SHOWN)]);
  return paid ? <FullInterviews past={past} userId={user.id} /> : <FreeInterview last={past[0] ?? null} />;
}

/** Without full access: one interview with a recorded officer, then its result. */
async function FreeInterview({ last }: { last: PastInterview | null }) {
  const t = await getT();
  const unlock = (
    <LinkButton href="/pricing" variant={last ? "primary" : "secondary"}>
      <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      {t("See full access")}
    </LinkButton>
  );
  if (!last)
    return (
      <SessionIntro
        picture="form"
        title={t("Your free mock interview")}
        lead={t("One interview, about 5 minutes, with all four parts of the real one. You get it once, so choose a quiet moment.")}
        facts={[
          { term: PART_NAMES.speaking, detail: "The oath, three questions about you and your Form N-400, and one word to explain." },
          { term: PART_NAMES.reading, detail: "Read a sentence on the screen out loud." },
          { term: PART_NAMES.writing, detail: "Type a sentence the officer says." },
          {
            term: PART_NAMES.civics,
            detail: t("{asked} official questions, {need} right to pass.", { ...CIVICS_RULES }),
          },
          {
            term: "The officer",
            detail:
              "A recording asks the questions, and your answers are compared with the official list. With full access an AI officer listens, answers and tells you how to do better.",
          },
          {
            term: "Your privacy",
            detail:
              "Your browser writes down what you say, and may use its own speech service for that. We save only the scores.",
          },
        ]}
        actions={
          <>
            <LinkButton href="/interview/free">{t("Start the free interview")}</LinkButton>
            {unlock}
          </>
        }
      />
    );

  const parts = passedParts(last.scores);
  return (
    <div className="flex flex-col gap-12">
      <div className="max-w-[720px]">
        <PageTop title={t("Mock interview")} picture="form">
          <p className="mt-2 max-w-prose text-body text-muted">
            {t("You have had your free interview. With full access you can practice as often as you like: new questions each time, an AI officer who checks every answer, and questions about your own form.")}
          </p>
          <div className="mt-6">{unlock}</div>
        </PageTop>
      </div>
      <Section title={t("Your result")} description={timeAgo(last.at, t)} className="max-w-[720px]">
        <RowList>
          {PARTS.map((part) => (
            <li key={part} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <p className="text-body font-medium text-foreground">{t(PART_NAMES[part])}</p>
                {(part === "speaking" || part === "civics") && (
                  <p className="mt-1 text-small tabular-nums text-muted">{partResult(part, last.scores, t)}</p>
                )}
              </div>
              <Badge tone={parts[part] ? "success" : "danger"}>{parts[part] ? t("Passed") : t("Not yet")}</Badge>
            </li>
          ))}
        </RowList>
      </Section>
    </div>
  );
}

async function FullInterviews({ past, userId }: { past: PastInterview[]; userId: string }) {
  const t = await getT();
  return (
    <div className="flex flex-col gap-12">
      <SessionIntro
        picture="form"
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
              "Your recordings go to our AI service (Groq) to be written down and checked. We don't save them, or what you say about yourself. You can use made-up details. If you fill in your own form, it stays in your browser, and each answer takes along only what your form says about that question.",
          },
        ]}
        actions={<LinkButton href="/interview/run">{t("Start the interview")}</LinkButton>}
      />

      <RowList className="max-w-[720px]">
        <RowLink
          href="/interview/officer"
          title={t("What the officer says")}
          meta={t("Every question and sentence, to hear and understand before you start")}
        />
      </RowList>

      <OwnFormCard userId={userId} />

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
                      {scores.free ? t("Free interview") : scores.full ? t("Full length") : t("Short")}, {timeAgo(at, t)}
                      {all ? "" : t(". Practice more: {value}", { value: t.list(failed) })}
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
