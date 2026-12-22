import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { EmptyLine, FactList, Section } from "@/components/ui/list";
import { MasteryList } from "@/components/course/topic-list";
import { QuizScoreList } from "@/components/course/quiz-score-list";
import { MaterialList } from "@/components/materials/material-list";

export default async function CourseOverviewPage(
  props: PageProps<"/courses/[courseId]">,
) {
  const { courseId } = await props.params;
  const supabase = await createClient();

  const [
    { count: materialCount },
    { data: recentMaterials },
    { count: quizAttemptCount },
    { data: recentAttempts },
    { data: topics },
    { data: masteryRows },
  ] = await Promise.all([
    supabase
      .from("materials")
      .select("id", { count: "exact", head: true })
      .eq("course_id", courseId),
    supabase
      .from("materials")
      .select("id, course_id, title, type, status, error_message, created_at")
      .eq("course_id", courseId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("course_id", courseId),
    supabase
      .from("quiz_attempts")
      .select("id, quiz_id, score, total, completed_at")
      .eq("course_id", courseId)
      .order("started_at", { ascending: false })
      .limit(5),
    supabase
      .from("topics")
      .select("id, name")
      .eq("course_id", courseId)
      .order("name", { ascending: true }),
    supabase
      .from("topic_mastery")
      .select("topic_id, mastery")
      .eq("course_id", courseId),
  ]);

  if ((materialCount ?? 0) === 0) {
    return (
      <EmptyState
        title="Add your first material"
        description="Upload a PDF or paste your notes. You can then ask questions about them, make flashcards and quizzes, and see which topics need work."
        action={<LinkButton href={`/courses/${courseId}/materials`}>Add material</LinkButton>}
      />
    );
  }

  const quizIds = Array.from(
    new Set((recentAttempts ?? []).map((attempt) => attempt.quiz_id)),
  );
  const { data: quizzes } =
    quizIds.length > 0
      ? await supabase.from("quizzes").select("id, title").in("id", quizIds)
      : { data: [] as { id: string; title: string }[] };
  const quizTitleById = new Map(
    (quizzes ?? []).map((quiz) => [quiz.id, quiz.title]),
  );

  const masteryByTopic = new Map(
    (masteryRows ?? []).map((row) => [row.topic_id, row.mastery]),
  );

  const topicRows = (topics ?? [])
    .map((topic) => ({
      id: topic.id,
      name: topic.name,
      mastery: masteryByTopic.get(topic.id) ?? null,
    }))
    .sort((a, b) => {
      const aStarted = a.mastery !== null;
      const bStarted = b.mastery !== null;
      if (aStarted && bStarted) return (a.mastery as number) - (b.mastery as number);
      if (aStarted) return -1;
      if (bStarted) return 1;
      return a.name.localeCompare(b.name);
    });

  const attemptedTopics = topicRows.filter((topic) => topic.mastery !== null);
  const overallMastery =
    attemptedTopics.length > 0
      ? Math.round(
          attemptedTopics.reduce((sum, topic) => sum + (topic.mastery as number), 0) /
            attemptedTopics.length,
        )
      : null;

  const attemptRows = (recentAttempts ?? []).map((attempt) => ({
    id: attempt.id,
    title: quizTitleById.get(attempt.quiz_id) ?? "Quiz",
    courseId,
    quizId: attempt.quiz_id,
    score: attempt.score,
    total: attempt.total,
    completedAt: attempt.completed_at,
  }));

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <Section
        title="Topics"
        description="Weakest first. Open one to practice it."
        action={
          topicRows.length > 0 && (
            <LinkButton href={`/courses/${courseId}/practice/${topicRows[0].id}`}>
              {topicRows[0].mastery === null ? "Start practicing" : "Practice weakest topic"}
            </LinkButton>
          )
        }
      >
        {topicRows.length > 0 ? (
          <MasteryList
            rows={topicRows.map((topic) => ({
              ...topic,
              href: `/courses/${courseId}/practice/${topic.id}`,
            }))}
          />
        ) : (
          <EmptyLine>We find topics in the materials you add. None have been found yet.</EmptyLine>
        )}
      </Section>

      <div className="flex min-w-0 flex-col gap-12">
        <Section title="So far">
          <FactList
            facts={[
              { term: "Average mastery", value: overallMastery === null ? "None yet" : `${overallMastery}%` },
              { term: "Topics started", value: `${attemptedTopics.length}/${topicRows.length}` },
              { term: "Materials", value: materialCount ?? 0 },
              { term: "Quiz attempts", value: quizAttemptCount ?? 0 },
            ]}
          />
        </Section>
        <Section title="Recent quizzes">
          {attemptRows.length > 0 ? (
            <QuizScoreList attempts={attemptRows} />
          ) : (
            <EmptyLine>No quizzes taken yet.</EmptyLine>
          )}
        </Section>
        <Section title="Recent materials">
          <MaterialList materials={recentMaterials ?? []} />
        </Section>
      </div>
    </div>
  );
}
