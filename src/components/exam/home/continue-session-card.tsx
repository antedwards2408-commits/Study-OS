import Link from "next/link";
import { ChevronRight, PlayCircle } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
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
    <Card className="border-brand/30 transition-[opacity,transform] duration-500 starting:opacity-0 starting:translate-y-1 motion-reduce:transition-none">
      <CardHeader title="Continue where you left off" description="Sessions you started but haven't finished." />
      <ul className="flex flex-col gap-2">
        {sessions.map((s) => (
          <li key={s.id}>
            <Link
              href={`/exam/session/${s.id}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 hover:bg-slate-50 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <PlayCircle className="h-5 w-5 flex-shrink-0 text-brand" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground truncate">
                    {MODE_LABEL[s.mode]}
                  </span>
                  <span className="block text-xs text-muted">Started {timeAgo(s.startedAt)}</span>
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-brand flex-shrink-0">
                Resume <ChevronRight className="h-4 w-4" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
