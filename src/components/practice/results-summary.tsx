import { MasteryMeter } from "@/components/course/topic-list";
import { Button, LinkButton } from "@/components/ui/button";
import { MarkedQuestion } from "@/components/ui/choice-list";
import { Section } from "@/components/ui/list";
import type { ScoredPracticeQuestion } from "@/lib/actions/practice";

export function ResultsSummary({
  topicName,
  score,
  total,
  initialMastery,
  mastery,
  questions,
  courseId,
  onPracticeAgain,
}: {
  topicName: string;
  score: number;
  total: number;
  initialMastery: number | null;
  mastery: number | null;
  questions: ScoredPracticeQuestion[];
  courseId: string;
  onPracticeAgain: () => void;
}) {
  const before = initialMastery === null ? null : Math.round(initialMastery);
  const after = mastery === null ? null : Math.round(mastery);

  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <div>
        <h2 className="text-title-3 wrap-anywhere text-foreground">{topicName}</h2>
        <p className="mt-4 font-mono text-metric tabular-nums text-foreground">
          {score}/{total}
        </p>
        {after !== null && (
          <div className="mt-6 max-w-sm">
            <p className="mb-2 text-body text-muted">
              {before === null
                ? "Your first mastery score for this topic."
                : before === after
                  ? "Mastery is unchanged."
                  : `Mastery went ${after > before ? "up" : "down"} from ${before}% to ${after}%.`}
            </p>
            <MasteryMeter value={after} name={topicName} />
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={onPracticeAgain}>Practice again</Button>
          <LinkButton href={`/courses/${courseId}/practice`} variant="secondary">
            All topics
          </LinkButton>
        </div>
      </div>

      <Section title="Questions">
        <ol className="divide-y divide-border border-y border-border">
          {questions.map((q, i) => (
            <MarkedQuestion
              key={q.id}
              number={i + 1}
              question={q.question}
              choices={q.choices}
              selected={q.selectedIndex}
              correct={q.correctIndex}
              explanation={q.explanation}
            />
          ))}
        </ol>
      </Section>
    </div>
  );
}
