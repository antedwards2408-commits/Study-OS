import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { EmptyState } from "@/components/ui/empty-state";
import { CreateCourseButton } from "@/components/courses/create-course-button";
import { DeleteCourseButton } from "@/components/courses/delete-course-button";
import { MasteryMeter } from "@/components/course/topic-list";
import { RowList } from "@/components/ui/list";

export default async function CoursesPage() {
  const supabase = await createClient();

  const [{ data: courses }, { data: materials }, { data: masteryRows }] =
    await Promise.all([
      supabase
        .from("courses")
        .select("id, name, subject, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("materials").select("course_id"),
      supabase.from("topic_mastery").select("course_id, mastery"),
    ]);

  const materialCounts = new Map<string, number>();
  for (const material of materials ?? []) {
    materialCounts.set(
      material.course_id,
      (materialCounts.get(material.course_id) ?? 0) + 1,
    );
  }

  const masteryTotals = new Map<string, { sum: number; count: number }>();
  for (const row of masteryRows ?? []) {
    const entry = masteryTotals.get(row.course_id) ?? { sum: 0, count: 0 };
    entry.sum += row.mastery;
    entry.count += 1;
    masteryTotals.set(row.course_id, entry);
  }

  const courseList = courses ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-title-1 text-foreground">Courses</h1>
          <p className="mt-2 text-body text-muted">Your own notes and PDFs, one course per subject.</p>
        </div>
        {courseList.length > 0 && <CreateCourseButton />}
      </div>

      {courseList.length === 0 ? (
        <EmptyState
          title="No courses yet"
          description="Make a course for a subject, such as pharmacology, and add your notes or PDFs. You can then ask questions about them and turn them into flashcards and quizzes."
          action={<CreateCourseButton label="Create a course" />}
        />
      ) : (
        <RowList>
          {courseList.map((course) => {
            const totals = masteryTotals.get(course.id);
            const count = materialCounts.get(course.id) ?? 0;
            return (
              <li key={course.id} className="flex items-center gap-2 md:gap-4">
                <Link
                  href={`/courses/${course.id}`}
                  className="press group grid min-w-0 flex-1 gap-x-6 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] md:items-center"
                >
                  <span className="min-w-0">
                    <span className="line-clamp-2 text-title-3 wrap-anywhere text-foreground group-hover:text-brand-text">
                      {course.name}
                    </span>
                    <span className="mt-1 block text-small text-muted">
                      {course.subject && `${course.subject}, `}
                      {count} {count === 1 ? "material" : "materials"}
                    </span>
                  </span>
                  <MasteryMeter value={totals ? totals.sum / totals.count : null} name={course.name} />
                </Link>
                <DeleteCourseButton courseId={course.id} courseName={course.name} />
              </li>
            );
          })}
        </RowList>
      )}
    </div>
  );
}
