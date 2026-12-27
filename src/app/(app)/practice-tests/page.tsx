import { PageTop } from "@/components/ui/page-top";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { DomainBreakdown, weakestTopics } from "@/components/exam/practice/domain-breakdown";
import { PracticeTopic } from "@/components/exam/practice/practice-topic";
import { StartExamButton } from "@/components/exam/practice/start-exam-button";
import { TestVersion } from "@/components/exam/practice/test-version";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Section } from "@/components/ui/list";
import { hasFullAccess } from "@/lib/billing/gate";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_2025, SENIOR_RULES, testByExamId, topicById } from "@/lib/exam/civics";
import { examTitle, getPracticeExams, type PracticeExamStatus } from "@/lib/exam/practice-exams";
import { getExamProfile } from "@/lib/exam/queries";
import { isFreeTest, type ExamFormat } from "@/lib/exam/exam-sets";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { EnglishNote } from "@/components/i18n/english-note";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Practice tests");

async function ExamRow({
  format,
  exam,
  primary,
  paid,
}: {
  format: ExamFormat;
  exam: PracticeExamStatus;
  primary: boolean;
  paid: boolean;
}) {
  const t = await getT();
  const title = t(...examTitle(format, exam.number));
  const { last, openSessionId } = exam;
  const locked = !paid && !isFreeTest(format, exam.number);
  const variant = primary ? "primary" : "secondary";
  const size = primary ? "md" : "sm";
  return (
    <li className="flex items-center justify-between gap-4 border-t border-border py-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body font-medium text-foreground">
          {title}
          {!paid && !locked && <Badge tone="success">{t("Free")}</Badge>}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-muted">
          {last ? (
            <>
              <span className="font-mono tabular-nums">
                {t("{correct} of {total}", { correct: last.correct, total: last.total })}
              </span>
              <Badge tone={last.passed ? "success" : "danger"}>{last.passed ? t("Passed") : t("Not passed")}</Badge>
              {!locked && (
                <Link
                  href={`/exam/sessions/${last.sessionId}/results`}
                  className="inline-flex min-h-6 items-center text-brand-text underline underline-offset-4"
                >
                  {t.rich("See results{value}", {
                    value: <span className="sr-only">{" "}{t("of {title}", { title })}</span>,
                  })}
                </Link>
              )}
            </>
          ) : openSessionId && !locked ? (
            t("Started, not submitted")
          ) : (
            <span>
              {t.rich("{value} questions", {
                value: <span className="font-mono tabular-nums">{exam.questions}</span>,
              })}
            </span>
          )}
        </p>
      </div>
      {locked ? (
        <LinkButton href="/pricing" variant={variant} size={size}>
          <Lock className="h-4 w-4" strokeWidth={1.5} aria-hidden />
          <span>
            {t.rich("Unlock{value}", { value: <span className="sr-only"> {title}</span> })}
          </span>
        </LinkButton>
      ) : (
        <StartExamButton format={format} number={exam.number} title={title} variant={variant} size={size}>
          {openSessionId ? t("Resume") : last ? t("Retake") : t("Start")}
        </StartExamButton>
      )}
    </li>
  );
}

export default async function PracticeExamsPage() {
  const t = await getT();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();
  const [profile, paid] = await Promise.all([getExamProfile(supabase, user.id), hasFullAccess()]);
  const chosen = testByExamId(profile?.exam_id);
  const test = chosen ?? CIVICS_2025;
  const { exams, topics, taken } = await getPracticeExams(supabase, user.id, test);

  // The one filled button: the test to go on with, or the first one not taken yet. Without full
  // access that is the free one, and once it is taken the way to the next.
  const next =
    exams.standard.find((e) => e.openSessionId && (paid || isFreeTest("standard", e.number))) ?? exams.standard.find((e) => !e.last) ?? exams.standard[0];
  const weakest = weakestTopics(topics).slice(0, 3);

  return (
    <div className="flex flex-col gap-12">
      <PageTop title={t("Practice tests")} picture="tiles">
        <p className="mt-2 max-w-prose text-body text-muted">
          {t.rich("{value} official questions, pass with {value2}, as on the {name}. Move between questions, mark some for review and submit when you're done.", {
            value: <span className="font-mono tabular-nums text-foreground">{test.asked}</span>,
            value2: <span className="font-mono tabular-nums text-foreground">{test.need}</span>,
            name: t(test.name),
          })}{" "}
          {paid && (
            <Link href="/exam#plan-settings" className="text-brand-text underline underline-offset-4">
              {t("Change test version")}
            </Link>
          )}
        </p>
        <EnglishNote className="mt-2" />
        {!paid && (
          <>
            <p className="mt-2 max-w-prose text-body text-foreground">
              {t.rich("Practice test 1 and {interview} are free. The other tests and everything else in PassN400 come with full access: ${usd} once, no subscription.", {
                usd: FULL_ACCESS.usd,
                interview: (
                  <Link href="/interview" className="text-brand-text underline underline-offset-4">
                    {t("one mock interview")}
                  </Link>
                ),
              })}{" "}
              <Link href="/pricing" className="text-brand-text underline underline-offset-4">
                {t("See what you get")}
              </Link>
            </p>
            <TestVersion value={chosen?.version ?? null} />
          </>
        )}
      </PageTop>

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Section title={t("Full practice tests")}>
          {exams.standard.length > 0 ? (
            <ol className="border-b border-border">
              {exams.standard.map((exam) => (
                <ExamRow key={exam.number} format="standard" exam={exam} primary={exam === next} paid={paid} />
              ))}
            </ol>
          ) : (
            <p className="text-body text-muted">{t("The official questions aren't loaded yet. Check back soon.")}</p>
          )}
        </Section>

        <Card>
          <h2 className="text-title-2 text-foreground">{t("Work on these first")}</h2>
          {weakest.length > 0 ? (
            <ul className="mt-4">
              {weakest.map((score) => {
                const topic = topicById(score.topicId);
                return (
                  <li
                    key={score.topicId}
                    className="flex items-center justify-between gap-4 border-t border-border py-4 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-body text-foreground">{t(topic?.name ?? "")}</p>
                      <p className="mt-1 text-small text-muted">
                        {t(topic?.domain ?? "")},{" "}
                        <span className="font-mono tabular-nums">
                          {t("{correct} of {total}", { correct: score.correct, total: score.total })}
                        </span>
                      </p>
                    </div>
                    <PracticeTopic topicId={score.topicId} name={t(topic?.name ?? "")} locked={!paid} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-body text-muted">
              {taken > 0
                ? t("No mistakes in your latest tests.")
                : t("Take one test and your weakest topics show up here.")}
            </p>
          )}
        </Card>
      </div>

      {taken > 0 && (
        <Section
          title={t("Results by section")}
          description={taken === 1 ? t("From the test you've taken.") : t("Your latest results in {taken} tests, added up.", { taken })}
          className="max-w-[720px]"
        >
          <DomainBreakdown test={test} scores={topics} locked={!paid} />
        </Section>
      )}

      {exams.senior.length > 0 && (
        <Section
          title={t("65/20 practice tests")}
          description={t("For people 65 or older who have been permanent residents for at least 20 years. {asked} questions from a shorter list of {senior}, pass with {need}.", {
            asked: SENIOR_RULES.asked,
            senior: test.senior.length,
            need: SENIOR_RULES.need,
          })}
          className="max-w-[720px]"
        >
          <ol className="border-b border-border">
            {exams.senior.map((exam) => (
              <ExamRow key={exam.number} format="senior" exam={exam} primary={false} paid={paid} />
            ))}
          </ol>
        </Section>
      )}

      <p className="max-w-prose text-small text-muted">
        {t("On the real test an officer asks the questions out loud and stops once you have passed or can no longer pass. Here you answer all of them, so your results cover more topics. Questions about your own state are only in the question bank, because their answers depend on where you live.")}
      </p>
    </div>
  );
}
