import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

// POST /api/exam/sessions accepts 5–60 items for practice/daily sessions.
const MIN_SESSION_COUNT = 5;
const MAX_SESSION_COUNT = 60;

/**
 * Questions the learner will actually get: practice/daily blocks request the
 * planned count clamped to what the session API accepts; review blocks are
 * served from the due queue as-is.
 */
function sessionCount(block: PlanBlockView): number {
  if (block.kind === "review") return block.questionCount;
  return Math.min(MAX_SESSION_COUNT, Math.max(MIN_SESSION_COUNT, Math.round(block.questionCount)));
}

export interface PlanBlockView {
  kind: "weak_area" | "review" | "mixed";
  categoryId?: string;
  minutes: number;
  questionCount: number;
  label: string;
}

const KIND_LABEL: Record<PlanBlockView["kind"], string> = {
  weak_area: "Weak area",
  review: "Mistake review",
  mixed: "Mixed practice",
};

/** The planner's labels are saved with the plan, in English. */
function planLabel(label: string, t: T): string {
  const [, topic] = /^Focus: (.+)$/.exec(label) ?? [];
  if (topic) return t("Focus: {topic}", { topic: t(topic) });
  const [, due] = /^Review (\d+) due questions?$/.exec(label) ?? [];
  if (due) return due === "1" ? t("Review 1 due question") : t("Review {count} due questions", { count: due });
  return t(label);
}

async function BlockAction({ block, primary }: { block: PlanBlockView; primary: boolean }) {
  const t = await getT();
  const variant = primary ? "primary" : "secondary";
  const size = primary ? "md" : "sm";
  if (block.kind === "review") {
    return (
      <LinkButton href="/exam/review" size={size} variant={variant}>
        {t.rich("Review{value}", { value: <span className="sr-only">: {planLabel(block.label, t)}</span> })}
      </LinkButton>
    );
  }
  const weakCategory = block.kind === "weak_area" ? block.categoryId : undefined;
  return (
    <StartSessionButton
      mode={weakCategory ? "practice" : "daily"}
      categoryId={weakCategory}
      count={sessionCount(block)}
      variant={variant}
      size={size}
    >
      {t.rich("Start{value}", { value: <span className="sr-only">: {planLabel(block.label, t)}</span> })}
    </StartSessionButton>
  );
}

/**
 * Today's plan as a divided list. The first block carries the page's one filled
 * button, unless an unfinished session above it already does.
 */
export async function PlanCard({
  blocks,
  totalMinutes,
  hasOpenSession = false,
}: {
  blocks: PlanBlockView[];
  totalMinutes: number;
  hasOpenSession?: boolean;
}) {
  const t = await getT();
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-title-2 text-foreground">{t("Today's plan")}</h2>
        <span className="shrink-0 font-mono text-small tabular-nums text-muted">
          {t("{totalMinutes} min", { totalMinutes })}
        </span>
      </div>

      {blocks.length === 0 ? (
        <p className="mt-2 text-body text-muted">
          {t("Nothing scheduled yet. Take the diagnostic so we can build your plan.")}
        </p>
      ) : (
        <ol className="mt-4">
          {blocks.map((block, i) => {
            const count = sessionCount(block);
            return (
              <li
                key={`${block.kind}-${block.categoryId ?? i}`}
                className="flex items-center justify-between gap-4 border-t border-border py-4 last:pb-0"
              >
                <div className="min-w-0">
                  <p className={i === 0 ? "text-title-3 text-foreground" : "text-body text-foreground"}>
                    {planLabel(block.label, t)}
                  </p>
                  <p className="mt-1 text-small text-muted">
                    {t.rich(count === 1 ? "{kind}, {count} question," : "{kind}, {count} questions,", {
                      kind: t(KIND_LABEL[block.kind]),
                      count: <span className="font-mono tabular-nums">{count}</span>,
                    })}{" "}
                    <span className="whitespace-nowrap">
                      {t.rich("{value} min", {
                        value: <span className="font-mono tabular-nums">{block.minutes}</span>,
                      })}
                    </span>
                  </p>
                </div>
                <BlockAction block={block} primary={i === 0 && !hasOpenSession} />
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
