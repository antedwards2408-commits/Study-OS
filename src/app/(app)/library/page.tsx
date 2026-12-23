import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MaterialList } from "@/components/materials/material-list";

export default async function LibraryPage() {
  const supabase = await createClient();

  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const [{ data: materials }, { data: courses }] = await Promise.all([
    supabase
      .from("materials")
      .select("id, course_id, title, type, status, error_message, created_at")
      .order("created_at", { ascending: false }),
    supabase.from("courses").select("id, name, subject"),
  ]);

  const courseNames = new Map((courses ?? []).map((c) => [c.id, c.name]));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-title-1 text-foreground">Library</h1>
        <p className="mt-2 text-body text-muted">Everything you&apos;ve added, newest first.</p>
      </div>

      {materials && materials.length > 0 ? (
        <MaterialList materials={materials} courseNames={courseNames} />
      ) : (
        <EmptyState
          title="Nothing to read yet"
          description="Notes and PDFs you add to a course appear here."
          action={<LinkButton href="/courses">Go to courses</LinkButton>}
        />
      )}
    </div>
  );
}
