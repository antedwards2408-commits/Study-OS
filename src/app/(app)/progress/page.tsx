import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { requireFullAccess } from "@/lib/billing/gate";
import { ExamCategories } from "@/components/progress/exam-categories";

export const metadata: Metadata = {
  title: "Progress - StudyOS",
};

export default async function ProgressPage() {
  const user = await requireFullAccess();
  const supabase = await createClient();

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-title-1 text-foreground">Progress</h1>
      <ExamCategories supabase={supabase} userId={user.id} />
    </div>
  );
}
