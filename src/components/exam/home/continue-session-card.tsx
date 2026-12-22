import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { timeAgo } from "@/components/dashboard/format";
import type { ExamSessionMode } from "@/types/exam";

export interface OpenSessionView {
  id: string;
  mode: ExamSessionMode;
  startedAt: string;
}

const MODE_LABEL: Record<ExamSessionMode, string> = {
  diagnostic: "Diagnostic assessment",
  simulation: "Exam simulation",
  practice: "Category practice",
  daily: "Daily practice",
};

/** Unfinished exam sessions (newest first). Renders nothing when there are none. */
export function ContinueSessionCard({ sessions }: { sessions: OpenSessionView[] }) {
  if (sessions.length === 0) return null;

  return (
    <Card>
      <h2 className="text-title-3 text-foreground">Continue where you left off</h2>
      <ul className="mt-4">
        {sessions.map((s, i) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-4 border-t border-border py-4 last:pb-0"
          >
            <div className="min-w-0">
              <p className="text-body text-foreground">{MODE_LABEL[s.mode]}</p>
              <p className="mt-1 text-small text-muted">Started {timeAgo(s.startedAt)}</p>
            </div>
            <LinkButton
              href={`/exam/session/${s.id}`}
              variant={i === 0 ? "primary" : "secondary"}
              size={i === 0 ? "md" : "sm"}
            >
              Resume<span className="sr-only"> {MODE_LABEL[s.mode]}</span>
            </LinkButton>
          </li>
        ))}
      </ul>
    </Card>
  );
}
