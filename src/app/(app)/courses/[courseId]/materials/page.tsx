import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { Section } from "@/components/ui/list";
import { AddMaterialButton } from "@/components/materials/add-material-button";
import { MaterialList } from "@/components/materials/material-list";
import { UploadForm } from "@/components/materials/upload-form";

export default async function MaterialsPage({ params }: PageProps<"/courses/[courseId]/materials">) {
  const { courseId } = await params;
  const supabase = await createClient();

  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const { data: materials } = await supabase
    .from("materials")
    .select("id, course_id, title, type, status, error_message, created_at")
    .eq("course_id", courseId)
    .order("created_at", { ascending: false });

  if (!materials || materials.length === 0) {
    return (
      <Section
        title="Add your first material"
        description="We pull out the text and topics so you can study from it."
        className="max-w-xl"
      >
        <UploadForm courseId={courseId} />
      </Section>
    );
  }

  return (
    <Section
      title="Materials"
      description="Open one to read it or ask about it."
      action={<AddMaterialButton courseId={courseId} />}
    >
      <MaterialList materials={materials} />
    </Section>
  );
}
