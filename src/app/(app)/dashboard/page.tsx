import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sevenDaysAgoIso } from "@/lib/time";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { EmptyLine, FactList, RowLink, RowList, Section, TextLink } from "@/components/ui/list";
import { MasteryList } from "@/components/course/topic-list";
import { QuizScoreList } from "@/components/course/quiz-score-list";
import { MaterialList } from "@/components/materials/material-list";

const MAX_COURSES = 5;
const SHORTCUTS = [
  { slug: "practice", label: "Practice" },
  { slug: "flashcards", label: "Flashcards" },
  { slug: "quizzes", label: "Quizzes" },
  { slug: "tutor", label: "Tutor" },
];

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/sign-in");

  const [{ data: profile }, { data: courses }, { data: materials }] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("id", user.id).single(),
    supabase
      .from("courses")
      .select("id, name, subject, color, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("materials")
      .select("id, course_id, title, type, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const rawName = profile?.full_name || profile?.email || user.email || "there";
  const firstName = rawName.includes("@") ? rawName.split("@")[0] : rawName.split(" ")[0];

  const courseList = courses ?? [];
  const materialList = materials ?? [];

  const courseNameById = new Map(courseList.map((c) => [c.id, c.name]));
  const materialCountByCourse = new Map<string, number>();
  for (const material of materialList) {
    materialCountByCourse.set(
      material.course_id,
      (materialCountByCourse.get(material.course_id) ?? 0) + 1,
    );
  }

  const recentMaterials = materialList.slice(0, 5);

  const sevenDaysAgo = sevenDaysAgoIso();

  const [
    { count: quizAttemptCount },
    { count: flashcardReviewCount },
    { count: practiceSessionCount },
    { data: recentAttempts },
    { data: masteryRows },
  ] = await Promise.all([
    supabase
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("started_at", sevenDaysAgo),
    supabase
      .from("flashcard_reviews")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("reviewed_at", sevenDaysAgo),
    supabase
      .from("practice_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("started_at", sevenDaysAgo),
    supabase
      .from("quiz_attempts")
      .select("id, quiz_id, course_id, score, total, completed_at")
      .eq("user_id", user.id)
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false })
      .limit(5),
    supabase
      .from("topic_mastery")
      .select("id, course_id, topic_id, mastery, attempts_count, last_attempt_at")
      .eq("user_id", user.id)
      .order("mastery", { ascending: true })
      .limit(6),
  ]);

  const quizIds = Array.from(new Set((recentAttempts ?? []).map((a) => a.quiz_id)));
  const topicIds = Array.from(new Set((masteryRows ?? []).map((t) => t.topic_id)));

  let quizzesData: { id: string; title: string }[] = [];
  let topicsData: { id: string; name: string }[] = [];

  const lookupQueries: PromiseLike<void>[] = [];
  if (quizIds.length > 0) {
    lookupQueries.push(
      supabase
        .from("quizzes")
        .select("id, title")
        .in("id", quizIds)
        .then(({ data }) => {
          quizzesData = data ?? [];
        }),
    );
  }
  if (topicIds.length > 0) {
    lookupQueries.push(
      supabase
        .from("topics")
        .select("id, name")
        .in("id", topicIds)
        .then(({ data }) => {
          topicsData = data ?? [];
        }),
    );
  }
  await Promise.all(lookupQueries);

  const quizTitleById = new Map(quizzesData.map((q) => [q.id, q.title]));
  const topicNameById = new Map(topicsData.map((t) => [t.id, t.name]));

  const primaryCourseId = recentMaterials[0]?.course_id ?? courseList[0]?.id ?? null;

  const topicRows = (masteryRows ?? []).map((row) => ({
    id: row.id,
    href: `/courses/${row.course_id}/practice/${row.topic_id}`,
    name: topicNameById.get(row.topic_id) ?? "Topic",
    meta: courseNameById.get(row.course_id),
    mastery: Number(row.mastery),
  }));

  const quizRows = (recentAttempts ?? []).map((attempt) => ({
    id: attempt.id,
    title: quizTitleById.get(attempt.quiz_id) ?? "Quiz",
    courseId: attempt.course_id,
    quizId: attempt.quiz_id,
    courseName: courseNameById.get(attempt.course_id),
    score: attempt.score,
    total: attempt.total,
    completedAt: attempt.completed_at,
  }));

  if (!primaryCourseId) {
    return (
      <div className="flex flex-col gap-8">
        <h1 className="text-title-1 text-foreground">Welcome, {firstName}</h1>
        <EmptyState
          title="Start with a course"
          description="Make a course for a subject, then add a PDF or your notes. You can ask questions about them, turn them into flashcards and quizzes, and practice the topics you find hardest."
          action={<LinkButton href="/courses">Go to courses</LinkButton>}
        />
      </div>
    );
  }

  const courseHref = `/courses/${primaryCourseId}`;

  return (
    <div className="flex flex-col gap-12">
      <div>
        <h1 className="text-title-1 text-foreground">Welcome back, {firstName}</h1>
        <Card className="mt-6">
          <h2 className="text-title-2 wrap-anywhere text-foreground">{courseNameById.get(primaryCourseId)}</h2>
          <p className="mt-1 text-body wrap-anywhere text-muted">
            {recentMaterials[0] ? `Last added: ${recentMaterials[0].title}` : "No materials yet."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <LinkButton href={recentMaterials[0] ? courseHref : `${courseHref}/materials`}>
              {recentMaterials[0] ? "Open course" : "Add material"}
            </LinkButton>
            {recentMaterials[0] &&
              SHORTCUTS.map(({ slug, label }) => (
                <LinkButton key={slug} href={`${courseHref}/${slug}`} variant="secondary">
                  {label}
                </LinkButton>
              ))}
          </div>
        </Card>
      </div>

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <div className="flex min-w-0 flex-col gap-12">
          <Section title="Topics" description="Weakest first, from your quizzes and practice.">
            {topicRows.length > 0 ? (
              <MasteryList rows={topicRows} />
            ) : (
              <EmptyLine>Take a quiz or practice a topic to see how well you know it.</EmptyLine>
            )}
          </Section>
          <Section title="Recent quizzes">
            {quizRows.length > 0 ? (
              <QuizScoreList attempts={quizRows} />
            ) : (
              <EmptyLine>No quizzes taken yet.</EmptyLine>
            )}
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-12">
          <Section title="Last 7 days">
            <FactList
              facts={[
                { term: "Flashcards reviewed", value: flashcardReviewCount ?? 0 },
                { term: "Quizzes", value: quizAttemptCount ?? 0 },
                { term: "Practice sessions", value: practiceSessionCount ?? 0 },
              ]}
            />
          </Section>
          <Section title="Courses">
            <RowList>
              {courseList.slice(0, MAX_COURSES).map((course) => {
                const count = materialCountByCourse.get(course.id) ?? 0;
                return (
                  <RowLink
                    key={course.id}
                    href={`/courses/${course.id}`}
                    title={course.name}
                    meta={`${count} ${count === 1 ? "material" : "materials"}`}
                  />
                );
              })}
            </RowList>
            {courseList.length > MAX_COURSES && (
              <TextLink href="/courses">All {courseList.length} courses</TextLink>
            )}
          </Section>
          {recentMaterials.length > 0 && (
            <Section title="Recent materials">
              <MaterialList materials={recentMaterials} courseNames={courseNameById} />
              {materialList.length > recentMaterials.length && <TextLink href="/library">Library</TextLink>}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
