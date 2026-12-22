import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LinkButton } from "@/components/ui/button";
import { MarkedQuestion } from "@/components/ui/choice-list";
import { RowLink, RowList, Section } from "@/components/ui/list";

export default async function QuizResultsPage({
  params,
}: PageProps<"/courses/[courseId]/quizzes/[quizId]/results/[attemptId]">) {
  const { courseId, quizId, attemptId } = await params;
  const supabase = await createClient();

  const [{ data: attempt }, { data: quiz }, { data: answers }, { data: questions }, { data: topics }] =
    await Promise.all([
      supabase
        .from("quiz_attempts")
        .select("id, score, total, completed_at, started_at")
        .eq("id", attemptId)
        .eq("quiz_id", quizId)
        .single(),
      supabase.from("quizzes").select("id, title").eq("id", quizId).eq("course_id", courseId).single(),
      supabase
        .from("quiz_answers")
        .select("id, question_id, topic_id, selected_index, is_correct")
        .eq("attempt_id", attemptId),
      supabase
        .from("quiz_questions")
        .select("id, question, choices, correct_index, explanation, order_index")
        .eq("quiz_id", quizId),
      supabase.from("topics").select("id, name").eq("course_id", courseId),
    ]);

  if (!attempt || !quiz) notFound();

  const questionById = new Map((questions ?? []).map((q) => [q.id, q]));
  const topicNameById = new Map((topics ?? []).map((t) => [t.id, t.name]));

  const rows = (answers ?? [])
    .map((answer) => {
      const question = questionById.get(answer.question_id);
      if (!question) return null;
      return {
        id: answer.id,
        selectedIndex: answer.selected_index,
        isCorrect: answer.is_correct,
        topicId: answer.topic_id,
        question: question.question,
        choices: question.choices,
        correctIndex: question.correct_index,
        explanation: question.explanation,
        orderIndex: question.order_index,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .sort((a, b) => a.orderIndex - b.orderIndex);

  // Topics behind the missed questions, most misses first.
  const missesByTopic = new Map<string, number>();
  for (const row of rows) {
    if (!row.isCorrect && row.topicId && topicNameById.has(row.topicId)) {
      missesByTopic.set(row.topicId, (missesByTopic.get(row.topicId) ?? 0) + 1);
    }
  }
  const missedTopics = [...missesByTopic].sort((a, b) => b[1] - a[1]);

  const percent = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const quizHref = `/courses/${courseId}/quizzes/${quizId}`;

  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <div>
        <h2 className="text-title-3 wrap-anywhere text-foreground">{quiz.title}</h2>
        <p className="mt-4 font-mono text-metric tabular-nums text-foreground">
          {attempt.score}/{attempt.total}
        </p>
        <p className="mt-2 text-body text-muted">
          <span className="font-mono tabular-nums">{percent}%</span> correct
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <LinkButton href={quizHref}>Retake quiz</LinkButton>
          <LinkButton href={`/courses/${courseId}/quizzes`} variant="secondary">
            All quizzes
          </LinkButton>
        </div>
      </div>

      {missedTopics.length > 0 && (
        <Section title="Practice what you missed">
          <RowList>
            {missedTopics.map(([topicId, misses]) => (
              <RowLink
                key={topicId}
                href={`/courses/${courseId}/practice/${topicId}`}
                title={topicNameById.get(topicId) as string}
                meta={`${misses} missed`}
              />
            ))}
          </RowList>
        </Section>
      )}

      {rows.length > 0 && (
        <Section title="Questions">
          <ol className="divide-y divide-border border-y border-border">
            {rows.map((row, i) => (
              <MarkedQuestion
                key={row.id}
                number={i + 1}
                question={row.question}
                choices={row.choices}
                selected={row.selectedIndex}
                correct={row.correctIndex}
                explanation={row.explanation}
                topic={row.topicId ? topicNameById.get(row.topicId) : undefined}
              />
            ))}
          </ol>
        </Section>
      )}
    </div>
  );
}
