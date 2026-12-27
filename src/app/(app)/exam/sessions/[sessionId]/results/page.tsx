import { TicketRow } from "@/components/ui/ticket";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { RangeScale, WIDE_RANGE } from "@/components/exam/home/readiness-gauge";
import { pct } from "@/components/exam/home/format";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { Section } from "@/components/ui/list";
import { DomainBreakdown, weakestTopics } from "@/components/exam/practice/domain-breakdown";
import { SavedExamAnswers, type ExamAnswerView } from "@/components/exam/practice/exam-results";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { hasFullAccess } from "@/lib/billing/gate";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { SENIOR_RULES, testByExamId, topicById, type CivicsTest, questionNumber } from "@/lib/exam/civics";
import { questionsById } from "@/lib/exam/live-questions";
import { examTitle } from "@/lib/exam/practice-exams";
import { passEstimate, passingAbility } from "@/lib/exam/readiness";
import { examCount, isFreeTest, type ExamFormat } from "@/lib/exam/exam-sets";
import type { AttemptRow, ExamSessionMode, ExamSessionRow } from "@/types/exam";
import { getT, pageMeta } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

export const generateMetadata = pageMeta("Session results");

type TopicResult = { topicId: string; correct: number; total: number };
type ResultAttempt = Pick<AttemptRow, "question_id" | "correct" | "partial_score" | "time_ms" | "response">;

const MODE_TITLE: Record<Exclude<ExamSessionMode, "simulation">, string> = {
  diagnostic: "Diagnostic",
  practice: "Practice",
  daily: "Daily practice",
};

/** Ability this close to the passing standard counts as near it. */
const NEAR_STANDARD = 0.2;

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Topic scores from the session's result jsonb, stored by the finish endpoint. */
function storedByTopic(final: Record<string, unknown> | null): TopicResult[] {
  const raw = final?.byCategory;
  if (!Array.isArray(raw)) return [];
  const rows: TopicResult[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const correct = num(e.correct);
    const total = num(e.total);
    if (typeof e.categoryId !== "string" || correct === null || total === null) continue;
    rows.push({ topicId: e.categoryId, correct, total });
  }
  return rows;
}

/** Posterior SD of the session's ability estimate, if the stored state has it. */
function abilitySe(result: Record<string, unknown>): number | null {
  const state = result.ability;
  const se = state && typeof state === "object" ? num((state as Record<string, unknown>).se) : null;
  return se !== null && se > 0 ? se : null;
}

/** The outcome in one sentence, plus one line of context. */
function outcome(args: {
  mode: ExamSessionMode;
  itemCount: number;
  correctCount: number;
  gap: number | null;
  se: number | null;
  t: T;
}): { title: string; detail: string } {
  const { mode, itemCount, correctCount, gap, se, t } = args;
  if (itemCount === 0) {
    return {
      title: t("No questions answered"),
      detail: t("This session ended before you submitted an answer."),
    };
  }
  if (mode === "diagnostic" && gap !== null) {
    // "Above" or "below" only when the likely range clears the standard; otherwise hedge.
    const sure = se !== null && Math.abs(gap) > 1.28 * se;
    const title =
      Math.abs(gap) < NEAR_STANDARD
        ? t("You're near the passing standard")
        : gap > 0
          ? t(sure ? "You're above the passing standard" : "You're probably above the passing standard")
          : t(sure ? "You're below the passing standard" : "You're probably below the passing standard");
    return { title, detail: t("A first estimate. It gets more reliable as you practice.") };
  }
  return {
    title: t("{correct} of {total} correct", { correct: correctCount, total: itemCount }),
    detail:
      correctCount === itemCount
        ? t("Nothing to correct in this session.")
        : t("Questions you missed come back in mistake review tomorrow."),
  };
}

const formatDay = (iso: string | null, t: T) =>
  iso ? new Date(iso).toLocaleDateString(t.locale, { dateStyle: "medium" }) : "";

/** Keeps numbers and their units in order inside Arabic. */
const ltr = (text: string) => `\u2066${text}\u2069`;

function formatMinutes(ms: number, t: T): string {
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return t("{value} min", { value: minutes });
  return ltr(`${Math.floor(minutes / 60)} h ${minutes % 60} min`);
}

/** One finished practice test: pass or fail, scores by section and topic, then every answer. */
async function PracticeExamResults({
  session,
  test,
  exam,
  topics,
  items,
  paid,
}: {
  session: Pick<ExamSessionRow, "id" | "finished_at">;
  test: CivicsTest;
  exam: { format: ExamFormat; number: number };
  topics: TopicResult[];
  items: ExamAnswerView[];
  paid: boolean;
}) {
  const t = await getT();
  const { need } = exam.format === "senior" ? SENIOR_RULES : test;
  const correct = items.filter((i) => i.correct).length;
  const passed = correct >= need;
  const weakest = weakestTopics(topics).slice(0, 3);

  return (
    <div className="flex flex-col gap-12">
      <div>
        <p className="text-small text-muted">
          {t(...examTitle(exam.format, exam.number))}, {formatDay(session.finished_at, t)}
        </p>
        <h1 className="mt-2 text-title-1 text-foreground">
          {passed ? t("You passed this practice test") : t("You didn't pass this practice test")}
        </h1>
        <p className="mt-6 text-metric tabular-nums text-foreground">
          {correct}
          <span className="text-title-2 font-normal tracking-normal text-muted">{" "}{t("of {items}", { items: items.length })}</span>
        </p>
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("You need {need} to pass.", { need })}{" "}
          {passed
            ? t("The real test asks different questions, so keep working on your weak topics.")
            : t("That's {value} more. Start with your weakest topics below.", { value: need - correct })}
        </p>
        <div className="mt-6">
          <TicketRow tickets={items.map((i) => ({ number: questionNumber(i.questionId), right: i.correct }))} />
        </div>
        {!paid && (
          <p className="mt-4 max-w-prose text-body text-foreground">
            {t("This test had {items} of the {bank} official questions, and the officer can ask any of them. Full access has the rest, {value} more full tests, practice on your weak topics and the mock interview. You pay ${usd} once.", {
              items: items.length,
              bank: test.bank,
              value: examCount(test, "standard") - 1,
              usd: FULL_ACCESS.usd,
            })}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-start gap-3">
          {!paid && <LinkButton href="/pricing">{t("Get full access for ${usd}", { usd: FULL_ACCESS.usd })}</LinkButton>}
          {paid && weakest[0] && (
            <StartSessionButton mode="practice" categoryId={weakest[0].topicId}>
              {t("Practice {name}", { name: t(topicById(weakest[0].topicId)?.name ?? "") })}
            </StartSessionButton>
          )}
          <LinkButton href="/practice-tests" variant={!paid || weakest[0] ? "secondary" : "primary"}>
            {t("All practice tests")}
          </LinkButton>
        </div>
      </div>

      <div className="grid items-start gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Section title={t("Knowledge by section")} description={t("Each block is one question.")}>
          <DomainBreakdown test={test} scores={topics} locked={!paid} />
        </Section>
        {weakest.length > 0 && (
          <Card>
            <h2 className="text-title-3 text-foreground">{t("Weakest topics")}</h2>
            <ol className="mt-4">
              {weakest.map((score) => (
                <li key={score.topicId} className="flex justify-between gap-4 border-t border-border py-3 text-body last:pb-0">
                  <span className="text-foreground">
                    {t(topicById(score.topicId)?.name ?? "")}
                    <span className="block text-small text-muted">{t(topicById(score.topicId)?.domain ?? "")}</span>
                  </span>
                  <span className="shrink-0 font-mono text-small tabular-nums text-muted">
                    {t("{correct} of {total}", { correct: score.correct, total: score.total })}
                  </span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-small text-muted">
              {t.rich("One test has only a few questions on each topic. The {link} page adds up all of yours.", {
                link: <Link href="/practice-tests" className="text-brand-text underline underline-offset-4">
                {t("Practice tests")}
              </Link>,
              })}
            </p>
          </Card>
        )}
      </div>

      <Section title={t("Your answers")} className="max-w-[720px]">
        <SavedExamAnswers sessionId={session.id} items={items} />
      </Section>
    </div>
  );
}

export default async function ExamSessionResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const t = await getT();
  const [{ sessionId }, query] = await Promise.all([params, searchParams]);
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const [{ data: session }, { data: attempts, error }, paid] = await Promise.all([
    supabase
      .from("exam_sessions")
      .select("id, exam_id, mode, started_at, finished_at, score, ability_estimate, result")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("attempts")
      .select("question_id, correct, partial_score, time_ms, response")
      .eq("session_id", sessionId)
      .eq("user_id", user.id),
    hasFullAccess(),
  ]);

  const test = testByExamId(session?.exam_id);
  if (!session || !test) notFound();
  if (!session.finished_at) redirect(`/exam/session/${session.id}`);

  if (error) throw new Error(`Couldn't load this session's answers: ${error.message}`);
  const attemptList: ResultAttempt[] = attempts ?? [];

  // The finish endpoint stores its payload at result.final (FinishResult).
  const result = (session.result ?? {}) as Record<string, unknown>;
  const final =
    result.final && typeof result.final === "object" && !Array.isArray(result.final)
      ? (result.final as Record<string, unknown>)
      : null;
  const topics = storedByTopic(final);

  if (session.mode === "simulation") {
    const exam = result.exam as { format: ExamFormat; number: number; marked: string[] } | undefined;
    const planned = Array.isArray(result.planned) ? (result.planned as string[]) : [];
    if (!exam) notFound();
    if (!paid && !isFreeTest(exam.format, exam.number)) redirect("/pricing");
    // The exam is submitted, so the official answers may be shown.
    const questions = await questionsById(planned);
    const byQuestion = new Map(attemptList.map((a) => [a.question_id, a]));
    const items = planned.flatMap((id): ExamAnswerView[] => {
      const attempt = byQuestion.get(id);
      const question = questions.get(id);
      if (!attempt || question?.type !== "short_answer") return [];
      return [
        {
          questionId: id,
          stem: question.stem,
          topic: topicById(question.category_id)?.name ?? "Civics",
          answers: attempt.response.type === "short_answer" ? attempt.response.answers : [],
          correct: attempt.correct,
          marked: exam.marked.includes(id),
          accepted: question.answer.accepted,
          note: question.answer.note,
          need: question.options.need,
          explanation: question.rationale,
        },
      ];
    });
    return <PracticeExamResults session={session} test={test} exam={exam} topics={topics} items={items} paid={paid} />;
  }
  if (!paid) redirect("/pricing");

  // ---- headline numbers ---------------------------------------------------------
  const itemCount = attemptList.length;
  const correctCount = attemptList.filter((a) => a.correct).length;
  const ability = num(final?.abilityEstimate) ?? num(session.ability_estimate);
  const gap = ability !== null ? ability - passingAbility(test) : null;
  const se = abilitySe(result);
  // Ten practice questions say little about passing, so only the diagnostic shows it.
  const range =
    session.mode === "diagnostic" && itemCount > 0 && ability !== null && se !== null
      ? passEstimate(ability, se, test)
      : null;

  const timed = attemptList.filter((a) => typeof a.time_ms === "number");
  const answeringMs = timed.reduce((sum, a) => sum + (a.time_ms ?? 0), 0);
  const { title, detail } = outcome({ mode: session.mode, itemCount, correctCount, gap, se, t });

  // Flags live in the browser and arrive in the URL: count only this session's questions.
  const answeredIds = new Set(attemptList.map((a) => a.question_id));
  const flagged = (typeof query.flagged === "string" ? query.flagged : "")
    .split(",")
    .filter((id) => answeredIds.has(id));
  const missedCount = itemCount - correctCount;
  const reviewHref = `/exam/review?session=${session.id}${
    flagged.length > 0 ? `&flagged=${encodeURIComponent(flagged.join(","))}` : ""
  }`;
  const reviewLabel =
    missedCount === 0
      ? t("Review {count} flagged", { count: flagged.length })
      : flagged.length > 0
        ? t("Review missed and flagged")
        : missedCount === 1
          ? t("Review 1 mistake")
          : t("Review {count} mistakes", { count: missedCount });
  const canReview = missedCount > 0 || flagged.length > 0;

  const facts = [
    { term: t("Correct answers"), value: t("{correct} of {total}", { correct: correctCount, total: itemCount }) },
    ...(flagged.length > 0 ? [{ term: t("Flagged questions"), value: String(flagged.length) }] : []),
    ...(timed.length > 0
      ? [
          { term: t("Time answering"), value: formatMinutes(answeringMs, t) },
          { term: t("Average per question"), value: ltr(`${Math.round(answeringMs / timed.length / 1000)} s`) },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-12">
      <div>
        <p className="text-small text-muted">
          {t(MODE_TITLE[session.mode])}, {formatDay(session.finished_at, t)}
        </p>
        <h1 className="mt-2 text-title-1 text-foreground">{title}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">{detail}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          {canReview && <LinkButton href={reviewHref}>{reviewLabel}</LinkButton>}
          <LinkButton href="/exam" variant={canReview ? "secondary" : "primary"}>
            {t("Back to Exam prep")}
          </LinkButton>
        </div>
      </div>

      {itemCount > 0 && (
        <div className="grid items-start gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="flex flex-col gap-8 lg:col-start-2 lg:row-start-1">
            {range && (
              <Card>
                <h2 className="text-title-3 text-foreground">{t("Chance of passing")}</h2>
                <p className="mt-4 text-metric tabular-nums text-foreground">
                  {pct(range.probability)}
                </p>
                <p className="mt-2 text-body text-foreground">
                  {t("Likely range")}{" "}
                  <span className="font-mono text-small tabular-nums">
                    {t("{value} to {value2}", { value: pct(range.low), value2: pct(range.high) })}
                  </span>
                </p>
                <RangeScale readiness={range} />
                <p className="mt-2 text-small text-muted">
                  {t("Based on this session alone.")}
                  {range.high - range.low >= WIDE_RANGE &&
                    t(" This range is wide, so treat the number as a rough guide.")}{" "}
                  {t("Pass readiness in Exam prep uses all your answers.")}
                </p>
              </Card>
            )}
            <section aria-labelledby="numbers-title">
              <h2 id="numbers-title" className="text-title-3 text-foreground">
                {t("This session")}
              </h2>
              <dl className="mt-2 border-b border-border">
                {facts.map((f) => (
                  <div key={f.term} className="flex justify-between gap-4 border-t border-border py-3 text-body">
                    <dt className="text-muted">{f.term}</dt>
                    <dd className="font-mono tabular-nums text-foreground">{f.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <Section title={t("Knowledge by section")} className="lg:col-start-1 lg:row-start-1">
            <DomainBreakdown
              test={test}
              scores={topics}
              practice={session.mode === "diagnostic"}
              testedOnly={session.mode !== "diagnostic"}
            />
          </Section>
        </div>
      )}
    </div>
  );
}
