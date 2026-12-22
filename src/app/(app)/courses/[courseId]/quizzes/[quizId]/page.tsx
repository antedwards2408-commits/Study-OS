import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/list";
import { QuizScoreList } from "@/components/course/quiz-score-list";
import { QuizRunner } from "@/components/quizzes/quiz-runner";

export default async function QuizPage({ params }: PageProps<"/courses/[courseId]/quizzes/[quizId]">) {
  const { courseId, quizId } = await params;
  const supabase = await createClient();

  const [{ data: quiz }, { data: questions }, { data: attempts }] = await Promise.all([
    supabase.from("quizzes").select("id, title, material_id").eq("id", quizId).eq("course_id", courseId).single(),
    supabase
      .from("quiz_questions")
      .select("id, question, choices, order_index")
      .eq("quiz_id", quizId)
      .order("order_index", { ascending: true }),
    supabase
      .from("quiz_attempts")
      .select("id, score, total, completed_at")
      .eq("quiz_id", quizId)
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false }),
  ]);

  if (!quiz) notFound();

  // Without the learner's time zone a clock time would be the server's, so show the date only.
  const { data: profile } = await supabase.from("exam_profiles").select("time_zone").maybeSingle();
  const timeZone = profile?.time_zone ?? undefined;

  const questionList = questions ?? [];

  if (questionList.length === 0) {
    return (
      <EmptyState
        title={quiz.title}
        description="This quiz has no questions. Make a new one from the same material."
        action={<LinkButton href={`/courses/${courseId}/quizzes`}>Back to quizzes</LinkButton>}
      />
    );
  }

  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <div>
        <h2 className="mb-4 text-title-3 wrap-anywhere text-foreground">{quiz.title}</h2>
        <QuizRunner
          quizId={quiz.id}
          courseId={courseId}
          questions={questionList.map((q) => ({ id: q.id, question: q.question, choices: q.choices }))}
        />
      </div>

      {attempts && attempts.length > 0 && (
        <Section title="Past attempts">
          <QuizScoreList
            attempts={attempts.map((attempt) => ({
              id: attempt.id,
              title: new Date(attempt.completed_at as string).toLocaleString("en-US", {
                dateStyle: "medium",
                timeStyle: timeZone ? "short" : undefined,
                timeZone,
              }),
              courseId,
              quizId,
              score: attempt.score,
              total: attempt.total,
              completedAt: attempt.completed_at,
            }))}
          />
        </Section>
      )}
    </div>
  );
}
