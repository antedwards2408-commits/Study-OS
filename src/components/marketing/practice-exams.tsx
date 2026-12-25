import { DomainBreakdown, type TopicScore } from "@/components/exam/practice/domain-breakdown";
import { CIVICS_2025 } from "@/lib/exam/civics";
import { SectionHeading } from "./section-heading";
import { getT } from "@/lib/i18n/server";

/** Sample result: 13 of 20, spread over the topics as in a real practice test. */
const SAMPLE: Record<string, [correct: number, total: number]> = {
  principles: [2, 3],
  system: [3, 7],
  rights: [2, 2],
  colonial: [2, 3],
  "1800s": [1, 1],
  recent: [2, 2],
  symbols: [1, 1],
  holidays: [0, 1],
};
const SCORES: TopicScore[] = CIVICS_2025.topics.map((t) => {
  const [correct, total] = SAMPLE[t.slug] ?? [0, 0];
  return { topicId: t.id, correct, total };
});

const POINTS = [
  {
    title: "The real length and pass mark",
    body: "20 questions and 12 to pass on the 2025 test, 10 and 6 on the 2008 test. There are shorter tests for people who qualify for the 65/20 rule.",
  },
  {
    title: "Move around freely",
    body: "Skip a question, mark it for review and come back. A last page shows what is still empty before you submit.",
  },
  {
    title: "No choices to pick from",
    body: "The officer won't give you options, so we don't either. You type or say your answer, and we check it against the official ones.",
  },
];

export async function PracticeExams() {
  const t = await getT();
  return (
    <section
      id="practice-tests"
      aria-labelledby="practice-tests-title"
      className="border-t border-border py-16 md:py-24 lg:py-32"
    >
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <div>
          <SectionHeading
            id="practice-tests-title"
            title={t("Practice tests that show where you lose points")}
            description={t("Each result is broken down by section and topic, so you know what to study next. The first test is free.")}
          />
          <dl className="mt-12 border-b border-border">
            {POINTS.map((point) => (
              <div key={point.title} data-reveal="rule" className="border-t border-border py-6">
                <dt className="text-title-3 text-foreground">{t(point.title)}</dt>
                <dd className="mt-2 max-w-prose text-body text-muted">{t(point.body)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <figure>
          <div inert data-reveal="object" className="rounded-2xl border border-border bg-surface p-4 select-none sm:p-8">
            <p className="text-small text-muted">{t("Practice test 1")}</p>
            <p className="mt-1 mb-6 text-title-2 text-foreground">{t("13 of 20, passed")}</p>
            <DomainBreakdown test={CIVICS_2025} scores={SCORES} practice={false} />
          </div>
          <figcaption className="mt-4 text-small text-muted">{t("A result as you will see it. Sample data.")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
