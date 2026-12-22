import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CourseTabs } from "@/components/course/course-tabs";

export default async function CourseLayout({
  children,
  params,
}: LayoutProps<"/courses/[courseId]">) {
  const { courseId } = await params;
  const supabase = await createClient();

  const { data: course } = await supabase
    .from("courses")
    .select("id, name, subject")
    .eq("id", courseId)
    .single();

  if (!course) notFound();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-title-2 wrap-anywhere md:text-title-1 text-foreground">{course.name}</h1>
        {course.subject && <p className="mt-1 text-body text-muted">{course.subject}</p>}
        <div className="mt-4">
          <CourseTabs courseId={course.id} />
        </div>
      </div>
      {children}
    </div>
  );
}
