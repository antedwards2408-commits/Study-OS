import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { timeAgo } from "@/lib/time";
import type { ExamSessionMode } from "@/types/exam";
import { getT } from "@/lib/i18n/server";

export interface OpenSessionView {
  id: string;
  mode: ExamSessionMode;
  startedAt: string;
}

const MODE_LABEL: Record<ExamSessionMode, string> = {
  diagnostic: "Diagnostic",
  simulation: "Practice test",
  practice: "Topic practice",
  daily: "Daily practice",
};

/** Unfinished exam sessions (newest first). Renders nothing when there are none. */
export async function ContinueSessionCard({ sessions }: { sessions: OpenSessionView[] }) {
  const t = await getT();
  if (sessions.length === 0) return null;

  return (
    <Card>
      <h2 className="text-title-3 text-foreground">{t("Continue where you left off")}</h2>
      <ul className="mt-4">
        {sessions.map((s, i) => (
          <li
            key={s.id}
            className="flex items-center justify-between gap-4 border-t border-border py-4 last:pb-0"
          >
            <div className="min-w-0">
              <p className="text-body text-foreground">{t(MODE_LABEL[s.mode])}</p>
              <p className="mt-1 text-small text-muted">{t("Started {value}", { value: timeAgo(s.startedAt, t) })}</p>
            </div>
            <LinkButton
              href={`/exam/session/${s.id}`}
              variant={i === 0 ? "primary" : "secondary"}
              size={i === 0 ? "md" : "sm"}
            >
              {t.rich("Resume{value}", { value: <span className="sr-only"> {t(MODE_LABEL[s.mode])}</span> })}
            </LinkButton>
          </li>
        ))}
      </ul>
    </Card>
  );
}
