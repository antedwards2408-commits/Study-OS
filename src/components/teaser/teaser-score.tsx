import type { Ref } from "react";
import { ExamAnswers } from "@/components/exam/practice/exam-results";
import { BankMap } from "@/components/marketing/bank-map";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button, LinkButton } from "@/components/ui/button";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { questionNumber, topicById } from "@/lib/exam/civics";
import { countMatches } from "@/lib/exam/short-answer";
import { TEASER_TEST, type TeaserQuestion } from "@/lib/exam/teaser";

/** The pass mark of the real test, as a share. */
const PASS_SHARE = TEASER_TEST.need / TEASER_TEST.asked;

export function TeaserScore({
  ref,
  questions,
  answers,
  counted,
  onCount,
  onRestart,
}: {
  ref: Ref<HTMLDivElement>;
  questions: TeaserQuestion[];
  answers: Record<string, string[]>;
  counted: string[];
  onCount: (id: string) => void;
  onRestart: () => void;
}) {
  const items = questions.map((q) => {
    const { stem, category_id, options } = q.question;
    const given = answers[q.id] ?? [];
    return {
      questionId: q.id,
      stem,
      topic: topicById(category_id)?.name ?? "",
      answers: given,
      correct: counted.includes(q.id) || countMatches(q.accepted, given) >= options.need,
      marked: false,
      accepted: q.accepted,
      note: q.note,
      need: options.need,
      explanation: q.explanation,
    };
  });
  const correct = items.filter((i) => i.correct).length;
  const missed = items.filter((i) => !i.correct).map((i) => i.topic);
  const onPace = correct / items.length >= PASS_SHARE;
  const left = TEASER_TEST.bank - items.length;

  const offer = (
    <LinkButton href="/pricing" size="lg">
      Unlock all {TEASER_TEST.bank} questions for ${FULL_ACCESS.usd}
    </LinkButton>
  );

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="page flex-1 py-12 md:py-16">
        <div ref={ref} tabIndex={-1} className="outline-none">
          <p className="text-small text-muted">Free diagnostic, 2025 civics test</p>
          <h1 className="mt-2 text-title-1 text-balance text-foreground">
            {onPace ? "That's a passing score so far" : "That's below the pass mark so far"}
          </h1>
          <p className="mt-6 flex items-baseline gap-3 text-foreground">
            <span className="font-mono text-metric tabular-nums">{correct}</span>
            <span className="font-mono text-title-2 tabular-nums text-muted">of {items.length}</span>
          </p>
          <p className="mt-4 max-w-prose text-reading text-muted">
            The real test asks {TEASER_TEST.asked} questions and you pass with {TEASER_TEST.need}, which is{" "}
            {Math.round(PASS_SHARE * 100)}%. You have {Math.round((correct / items.length) * 100)}% on{" "}
            {items.length} questions.{" "}
            {onPace
              ? `That is too few to say you're ready: the officer can pick from ${TEASER_TEST.bank}.`
              : `It is a small sample, but it shows where to start. The officer can pick from ${TEASER_TEST.bank}.`}
          </p>
          {missed.length > 0 && (
            <p className="mt-4 max-w-prose text-reading text-foreground">Study first: {missed.slice(0, 3).join(", ")}.</p>
          )}
          <div className="mt-8">{offer}</div>
        </div>

        <div className="mt-16 grid items-start gap-x-16 gap-y-12 lg:grid-cols-2">
          <section aria-labelledby="teaser-answers">
            <h2 id="teaser-answers" className="mb-4 text-title-2 text-foreground">
              Your answers
            </h2>
            <ExamAnswers items={items} startWith="all" onAccept={async (id) => onCount(id)} />
          </section>

          <section aria-labelledby="teaser-map">
            <h2 id="teaser-map" className="text-title-2 text-foreground">
              {left} questions you haven&apos;t seen
            </h2>
            <p className="mt-1 mb-4 text-body text-muted">
              Every square is one official question. The filled ones are the {items.length} you just answered.
            </p>
            <BankMap
              test={TEASER_TEST}
              results={Object.fromEntries(items.map((i) => [questionNumber(i.questionId), i.correct]))}
            />
          </section>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3 border-t border-border pt-8">
          {offer}
          <Button type="button" variant="ghost" size="lg" onClick={onRestart}>
            Start again
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
