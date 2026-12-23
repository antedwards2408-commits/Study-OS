import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { ExamCategories } from "@/components/progress/exam-categories";
import { MasteryList, answersLabel, type MasteryRow } from "@/components/course/topic-list";
import { QuizScoreList, type QuizScoreRow } from "@/components/course/quiz-score-list";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { EmptyLine, FactList, RowList, Section } from "@/components/ui/list";
import { sevenDaysAgoIso, timeAgo } from "@/lib/time";

/** Coursework topics shown before "Show all". */
const TOPICS_SHOWN = 5;

interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  timestamp: string;
}

// The GLOBAL progress view: NCLEX categories first, then the learner's own
// courses. A per-course view lives on each course's Overview tab.
export default async function ProgressPage() {
  const supabase = await createClient();
  const user = await getSessionUser();

  if (!user) redirect("/sign-in");

  const weekAgoIso = sevenDaysAgoIso();

  const [
    { data: courses },
    { data: topics },
    { data: mastery },
    { data: quizAttempts },
    { data: practiceSessions },
    { data: materials },
    { data: flashcardReviews },
    { count: totalQuizAttempts },
    { count: totalPracticeSessions },
    { count: totalFlashcardReviews },
    { count: totalFlashcardsKnown },
    { count: totalMaterials },
    { count: quizAttemptsThisWeek },
    { count: practiceSessionsThisWeek },
    { count: flashcardReviewsThisWeek },
  ] = await Promise.all([
    supabase.from("courses").select("id, name, subject, color").eq("user_id", user.id),
    supabase.from("topics").select("id, course_id, name").eq("user_id", user.id),
    supabase
      .from("topic_mastery")
      .select("id, course_id, topic_id, mastery, attempts_count, last_attempt_at")
      .eq("user_id", user.id)
      .order("mastery", { ascending: true }),
    supabase
      .from("quiz_attempts")
      .select("id, quiz_id, course_id, score, total, completed_at")
      .eq("user_id", user.id)
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false })
      .limit(10),
    supabase
      .from("practice_sessions")
      .select("id, course_id, topic_id, score, total, completed_at")
      .eq("user_id", user.id)
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: false })
      .limit(10),
    supabase
      .from("materials")
      .select("id, course_id, title, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("flashcard_reviews")
      .select("id, flashcard_id, known, reviewed_at")
      .eq("user_id", user.id)
      .order("reviewed_at", { ascending: false })
      .limit(30),
    supabase
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("completed_at", "is", null),
    supabase
      .from("practice_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("completed_at", "is", null),
    supabase
      .from("flashcard_reviews")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("flashcard_reviews")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("known", true),
    supabase
      .from("materials")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("quiz_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("completed_at", "is", null)
      .gte("completed_at", weekAgoIso),
    supabase
      .from("practice_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("completed_at", "is", null)
      .gte("completed_at", weekAgoIso),
    supabase
      .from("flashcard_reviews")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("reviewed_at", weekAgoIso),
  ]);

  const coursesData = courses ?? [];
  const topicsData = topics ?? [];
  const masteryData = mastery ?? [];
  const quizAttemptsData = quizAttempts ?? [];
  const practiceSessionsData = practiceSessions ?? [];
  const materialsData = materials ?? [];
  const flashcardReviewsData = flashcardReviews ?? [];

  const hasAnyActivity =
    coursesData.length > 0 ||
    (totalQuizAttempts ?? 0) > 0 ||
    (totalPracticeSessions ?? 0) > 0 ||
    (totalFlashcardReviews ?? 0) > 0 ||
    (totalMaterials ?? 0) > 0;

  // Lookup maps to join the flat tables above without relying on PostgREST
  // embedded-resource typing (the shared Database type declares no FK
  // Relationships, so manual joins keep this fully type-safe).
  const courseNameById = new Map(coursesData.map((c) => [c.id, c.name]));
  const topicNameById = new Map(topicsData.map((t) => [t.id, t.name]));

  // ---- Topic mastery (every assessed topic, weakest first) ----
  const topicRows: MasteryRow[] = masteryData.map((m) => ({
    id: m.id,
    href: `/courses/${m.course_id}/practice/${m.topic_id}`,
    name: topicNameById.get(m.topic_id) ?? "Topic",
    meta: [courseNameById.get(m.course_id), answersLabel(m.attempts_count), m.last_attempt_at && `last ${timeAgo(m.last_attempt_at)}`]
      .filter(Boolean)
      .join(", "),
    mastery: Number(m.mastery),
  }));

  // ---- Per-course progress summary ----
  const topicCountByCourse = new Map<string, number>();
  for (const t of topicsData) {
    topicCountByCourse.set(t.course_id, (topicCountByCourse.get(t.course_id) ?? 0) + 1);
  }

  const masteryValuesByCourse = new Map<string, number[]>();
  for (const m of masteryData) {
    const arr = masteryValuesByCourse.get(m.course_id) ?? [];
    arr.push(m.mastery);
    masteryValuesByCourse.set(m.course_id, arr);
  }

  const courseRows: MasteryRow[] = coursesData.map((c) => {
    const masteries = masteryValuesByCourse.get(c.id) ?? [];
    const topicCount = topicCountByCourse.get(c.id) ?? 0;
    return {
      id: c.id,
      href: `/courses/${c.id}`,
      name: c.name,
      meta:
        topicCount === 0
          ? "No topics yet"
          : `${masteries.length} of ${topicCount} ${topicCount === 1 ? "topic" : "topics"} started`,
      mastery:
        masteries.length > 0 ? masteries.reduce((sum, v) => sum + Number(v), 0) / masteries.length : null,
    };
  });

  // ---- Recent quiz scores ----
  const quizIds = Array.from(new Set(quizAttemptsData.map((a) => a.quiz_id)));
  const { data: quizzesData } =
    quizIds.length > 0
      ? await supabase.from("quizzes").select("id, title").in("id", quizIds)
      : { data: [] as { id: string; title: string }[] };
  const quizTitleById = new Map((quizzesData ?? []).map((q) => [q.id, q.title]));

  const quizScoreRows: QuizScoreRow[] = quizAttemptsData.map((a) => ({
    id: a.id,
    title: quizTitleById.get(a.quiz_id) ?? "Quiz",
    courseId: a.course_id,
    quizId: a.quiz_id,
    courseName: courseNameById.get(a.course_id),
    score: a.score,
    total: a.total,
    completedAt: a.completed_at,
  }));

  // ---- Recent activity feed (merge + sort every source) ----
  const quizActivity: ActivityItem[] = quizScoreRows.map((q) => ({
    id: `quiz-${q.id}`,
    title: `Scored ${q.score}/${q.total} on ${q.title}`,
    subtitle: q.courseName ?? "",
    timestamp: q.completedAt as string,
  }));

  const practiceActivity: ActivityItem[] = practiceSessionsData.map((p) => ({
    id: `practice-${p.id}`,
    title: `Practiced ${topicNameById.get(p.topic_id) ?? "a topic"}, ${p.score}/${p.total}`,
    subtitle: courseNameById.get(p.course_id) ?? "",
    timestamp: p.completed_at as string,
  }));

  const materialActivity: ActivityItem[] = materialsData.map((m) => ({
    id: `material-${m.id}`,
    title: `Added ${m.title}`,
    subtitle: courseNameById.get(m.course_id) ?? "",
    timestamp: m.created_at,
  }));

  // Flashcard reviews have no "session" concept in the schema, so group
  // same-day, same-course reviews into one feed entry to keep the feed
  // readable instead of flooding it with one row per card.
  const flashcardIds = Array.from(new Set(flashcardReviewsData.map((r) => r.flashcard_id)));
  const { data: flashcardsData } =
    flashcardIds.length > 0
      ? await supabase.from("flashcards").select("id, course_id").in("id", flashcardIds)
      : { data: [] as { id: string; course_id: string }[] };
  const flashcardCourseById = new Map((flashcardsData ?? []).map((f) => [f.id, f.course_id]));

  interface FlashcardGroup {
    courseId: string;
    count: number;
    known: number;
    latest: string;
  }
  const flashcardGroups = new Map<string, FlashcardGroup>();
  for (const review of flashcardReviewsData) {
    const courseId = flashcardCourseById.get(review.flashcard_id) ?? "unknown";
    const day = review.reviewed_at.slice(0, 10);
    const key = `${courseId}-${day}`;
    const existing = flashcardGroups.get(key);
    if (existing) {
      existing.count += 1;
      if (review.known) existing.known += 1;
      if (review.reviewed_at > existing.latest) existing.latest = review.reviewed_at;
    } else {
      flashcardGroups.set(key, {
        courseId,
        count: 1,
        known: review.known ? 1 : 0,
        latest: review.reviewed_at,
      });
    }
  }

  const flashcardActivity: ActivityItem[] = Array.from(flashcardGroups.entries()).map(
    ([key, g]) => ({
      id: `flashcards-${key}`,
        title: `Reviewed ${g.count} flashcard${g.count === 1 ? "" : "s"} (knew ${g.known})`,
      subtitle: courseNameById.get(g.courseId) ?? "",
      timestamp: g.latest,
    }),
  );

  const recentActivity = [...quizActivity, ...practiceActivity, ...flashcardActivity, ...materialActivity]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  const activityThisWeek =
    (quizAttemptsThisWeek ?? 0) + (practiceSessionsThisWeek ?? 0) + (flashcardReviewsThisWeek ?? 0);

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-col gap-8">
        <h1 className="text-title-1 text-foreground">Progress</h1>
        <ExamCategories supabase={supabase} userId={user.id} />
      </div>

      <div>
        <h2 className="text-title-1 text-foreground">Coursework</h2>
        <p className="mt-2 text-body text-muted">
          From your own notes and PDFs. It doesn&apos;t count toward your exam readiness.
        </p>

        {!hasAnyActivity ? (
          <div className="mt-8">
            <EmptyState
              title="No coursework yet"
              description="Add notes or a PDF to a course to make flashcards and quizzes from it."
              action={
                <LinkButton href="/courses" variant="secondary">
                  Go to courses
                </LinkButton>
              }
            />
          </div>
        ) : (
          <div className="mt-8 grid items-start gap-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
            <div className="flex min-w-0 flex-col gap-12">
              <Section title="Topics" description="Weakest first. Open one to practice it.">
                {topicRows.length > 0 ? (
                  <>
                    <MasteryList rows={topicRows.slice(0, TOPICS_SHOWN)} />
                    {topicRows.length > TOPICS_SHOWN && (
                      <details className="group">
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-body text-brand-text underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                          <span className="group-open:hidden">
                            Show {topicRows.length - TOPICS_SHOWN} more
                          </span>
                          <span className="hidden group-open:inline">Show fewer</span>
                        </summary>
                        <MasteryList rows={topicRows.slice(TOPICS_SHOWN)} />
                      </details>
                    )}
                  </>
                ) : (
                  <EmptyLine>Take a quiz or practice a topic to see how well you know it.</EmptyLine>
                )}
              </Section>
              {courseRows.length > 0 && (
                <Section title="Courses" description="Average across the topics you've started.">
                  <MasteryList rows={courseRows} />
                </Section>
              )}
              <Section title="Recent quizzes">
                {quizScoreRows.length > 0 ? (
                  <QuizScoreList attempts={quizScoreRows} />
                ) : (
                  <EmptyLine>No quizzes taken yet.</EmptyLine>
                )}
              </Section>
            </div>

            <div className="flex min-w-0 flex-col gap-12">
              <Section title="Totals" description={`${activityThisWeek} ${activityThisWeek === 1 ? "activity" : "activities"} in the last 7 days.`}>
                <FactList
                  facts={[
                                        { term: "Quizzes", value: totalQuizAttempts ?? 0 },
                    { term: "Practice sessions", value: totalPracticeSessions ?? 0 },
                    { term: "Flashcards reviewed", value: totalFlashcardReviews ?? 0 },
                    { term: "Flashcards you knew", value: totalFlashcardsKnown ?? 0 },
                  ]}
                />
              </Section>
              {recentActivity.length > 0 && (
                <Section title="Recent activity">
                  <RowList>
                    {recentActivity.map((item) => (
                      <li key={item.id} className="py-3">
                        <p className="text-body wrap-anywhere text-foreground">{item.title}</p>
                        <p className="mt-1 text-small text-muted">
                          {[item.subtitle, timeAgo(item.timestamp)].filter(Boolean).join(", ")}
                        </p>
                      </li>
                    ))}
                  </RowList>
                </Section>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
