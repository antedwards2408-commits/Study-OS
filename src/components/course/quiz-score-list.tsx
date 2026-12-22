import { RowLink, RowList } from "@/components/ui/list";
import { timeAgo } from "@/lib/time";

export interface QuizScoreRow {
  id: string;
  title: string;
  courseId: string;
  quizId: string;
  courseName?: string;
  score: number;
  total: number;
  /** null for an attempt that never finished submitting. */
  completedAt: string | null;
}

/** Quiz attempts, newest first; a finished one opens its results. */
export function QuizScoreList({ attempts }: { attempts: QuizScoreRow[] }) {
  return (
    <RowList>
      {attempts.map((attempt) => {
        const quizHref = `/courses/${attempt.courseId}/quizzes/${attempt.quizId}`;
        const done = attempt.completedAt !== null;
        return (
          <RowLink
            key={attempt.id}
            href={done ? `${quizHref}/results/${attempt.id}` : quizHref}
            title={attempt.title}
            meta={[attempt.courseName, done ? timeAgo(attempt.completedAt) : "Not finished"]
              .filter(Boolean)
              .join(", ")}
            trailing={
              done && (
                <span className="font-mono text-body tabular-nums text-foreground">
                  {attempt.score}/{attempt.total}
                </span>
              )
            }
          />
        );
      })}
    </RowList>
  );
}
