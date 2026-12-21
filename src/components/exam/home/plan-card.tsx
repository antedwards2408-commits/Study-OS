import { Clock, Repeat, Shuffle, Target } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { StartSessionButton } from "@/components/exam/start-session-button";

// The session API serves a fixed number of items per mode (the shared start
// button doesn't send a count), so show what the learner will actually get.
const SESSION_ITEM_COUNT = { practice: 10, daily: 20 } as const;

function displayCount(block: PlanBlockView): number {
  if (block.kind === "review") return block.questionCount;
  return block.kind === "weak_area" && block.categoryId
    ? SESSION_ITEM_COUNT.practice
    : SESSION_ITEM_COUNT.daily;
}

export interface PlanBlockView {
  kind: "weak_area" | "review" | "mixed";
  categoryId?: string;
  minutes: number;
  questionCount: number;
  label: string;
}

const KIND_META = {
  weak_area: { icon: Target, title: "Weak area", iconClass: "text-danger bg-red-50" },
  review: { icon: Repeat, title: "Mistake review", iconClass: "text-warning bg-amber-50" },
  mixed: { icon: Shuffle, title: "Mixed practice", iconClass: "text-brand bg-brand-soft" },
} as const;

function BlockAction({ block }: { block: PlanBlockView }) {
  if (block.kind === "review") {
    return (
      <LinkButton href="/exam/review" size="sm" variant="secondary">
        Review
      </LinkButton>
    );
  }
  if (block.kind === "weak_area" && block.categoryId) {
    return (
      <StartSessionButton mode="practice" categoryId={block.categoryId} variant="secondary" size="sm">
        Start
      </StartSessionButton>
    );
  }
  return (
    <StartSessionButton mode="daily" variant="secondary" size="sm">
      Start
    </StartSessionButton>
  );
}

export function PlanCard({
  blocks,
  totalMinutes,
}: {
  blocks: PlanBlockView[];
  totalMinutes: number;
}) {
  return (
    <Card>
      <CardHeader
        title="Today's plan"
        description="Built from your weakest categories, due reviews and the days you have left."
        action={
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted flex-shrink-0">
            <Clock className="h-3.5 w-3.5" /> {totalMinutes} min
          </span>
        }
      />

      {blocks.length === 0 ? (
        <p className="text-sm text-muted">
          Nothing scheduled yet. Take the diagnostic so we can build your plan.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {blocks.map((block, i) => {
            const meta = KIND_META[block.kind];
            const Icon = meta.icon;
            const count = displayCount(block);
            return (
              <li
                key={`${block.kind}-${block.categoryId ?? i}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 transition-[opacity,transform] duration-500 starting:opacity-0 starting:translate-y-1 motion-reduce:transition-none"
                style={{ transitionDelay: `${i * 60}ms` }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${meta.iconClass}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{block.label}</p>
                    <p className="text-xs text-muted">
                      {meta.title} · {count} question{count === 1 ? "" : "s"} ·{" "}
                      {block.minutes} min
                    </p>
                  </div>
                </div>
                <BlockAction block={block} />
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
