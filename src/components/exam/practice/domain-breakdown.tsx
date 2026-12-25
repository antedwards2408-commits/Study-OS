import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { PracticeTopic } from "./practice-topic";
import type { CivicsTest } from "@/lib/exam/civics";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

export type TopicScore = { topicId: string; correct: number; total: number };

/** Up to this many questions a bar shows each one; above it, a plain share. */
const MAX_SEGMENTS = 20;
/** Fewer answers than this say little about a topic. */
const FEW = 3;

/** The pass mark on every version of the test is 60%. */
export function standing({ correct, total }: { correct: number; total: number }) {
  if (total === 0) return { label: "Not tested", tone: "neutral" as const };
  if (total < FEW) return { label: "Too few to judge", tone: "neutral" as const };
  const share = correct / total;
  if (share < 0.6) return { label: "Needs work", tone: "danger" as const };
  if (share < 0.8) return { label: "Nearly there", tone: "warning" as const };
  return { label: "Strong", tone: "success" as const };
}

/** Topics with mistakes, weakest first. Few questions count for less: 0 of 3 comes before 0 of 1. */
export function weakestTopics(scores: TopicScore[]): TopicScore[] {
  const share = (t: TopicScore) => (t.correct + 1) / (t.total + 2);
  return scores.filter((t) => t.correct < t.total).sort((a, b) => share(a) - share(b));
}

const FILL = { neutral: "bg-brand", danger: "bg-danger", warning: "bg-warning", success: "bg-success" };

async function ScoreBar({ correct, total, label }: { correct: number; total: number; label: string }) {
  const t = await getT();
  const { tone } = standing({ correct, total });
  if (total === 0 || total > MAX_SEGMENTS) {
    return (
      <ProgressBar
        value={total > 0 ? (correct / total) * 100 : 0}
        tone={tone === "neutral" ? "brand" : tone}
        label={label}
      />
    );
  }
  return (
    <div role="img" aria-label={t("{label}: {correct} of {total}", { label, correct, total })} className="flex gap-1">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-2 flex-1 rounded-[2px]", i < correct ? FILL[tone] : "bg-fill-strong")} />
      ))}
    </div>
  );
}

/**
 * Scores by official section, then by topic inside it, like the "Knowledge and Skills" part
 * of an SAT score report.
 */
export async function DomainBreakdown({
  test,
  scores,
  practice = true,
  locked = false,
  testedOnly = false,
}: {
  test: CivicsTest;
  scores: TopicScore[];
  /** Show a practice button on topics with mistakes. */
  practice?: boolean;
  /** Those buttons lead to the $10 page. */
  locked?: boolean;
  /** Leave out topics without any question, for sets that cover only part of the list. */
  testedOnly?: boolean;
}) {
  const t = await getT();
  const byTopic = new Map(scores.map((s) => [s.topicId, s]));
  const domains = [...new Set(test.topics.map((t) => t.domain))].map((name) => {
    const topics = test.topics
      .filter((t) => t.domain === name)
      .map((t) => ({ ...t, correct: byTopic.get(t.id)?.correct ?? 0, total: byTopic.get(t.id)?.total ?? 0 }))
      .filter((t) => t.total > 0 || !testedOnly);
    return {
      name,
      topics,
      weight: topics.reduce((sum, t) => sum + t.weight, 0),
      correct: topics.reduce((sum, t) => sum + t.correct, 0),
      total: topics.reduce((sum, t) => sum + t.total, 0),
    };
  });

  return (
    <div className="flex flex-col gap-8">
      {domains.filter((d) => d.topics.length > 0).map((d) => {
        const { label, tone } = standing(d);
        return (
          <section key={d.name} aria-label={t(d.name)} className="border-t border-border pt-6">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h3 className="text-title-3 text-foreground">{t(d.name)}</h3>
              <Badge tone={tone}>{t(label)}</Badge>
            </div>
            <p className="mt-1 mb-3 text-small text-muted">
              {t.rich("{value} of the official list, {value2} correct", {
                value: <span className="font-mono tabular-nums">{Math.round(d.weight * 100)}%</span>,
                value2: <span className="font-mono tabular-nums">
                {t("{correct} of {total}", { correct: d.correct, total: d.total })}
              </span>,
              })}
            </p>
            <ScoreBar correct={d.correct} total={d.total} label={t(d.name)} />

            <ul className="mt-4">
              {d.topics.map((topic) => {
                const s = standing(topic);
                return (
                  <li key={topic.id} className="flex min-h-14 items-center justify-between gap-4 border-t border-border py-3">
                    <div className="min-w-0">
                      <p className="text-body text-foreground">{t(topic.name)}</p>
                      <p className="text-small text-muted">
                        {topic.total === 0 ? (
                          t("Not tested yet")
                        ) : (
                          <>
                            <span className="font-mono tabular-nums">
                              {t("{correct} of {total}", { correct: topic.correct, total: topic.total })}
                            </span>
                            {`, ${t(s.label).toLowerCase()}`}
                          </>
                        )}
                      </p>
                    </div>
                    {practice && topic.correct < topic.total && (
                      <PracticeTopic topicId={topic.id} name={topic.name} locked={locked} />
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
