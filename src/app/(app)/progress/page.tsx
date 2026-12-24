import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { ExamCategories } from "@/components/progress/exam-categories";

export const metadata: Metadata = {
  title: "Progress - StudyOS",
};

export default async function ProgressPage() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const supabase = await createClient();

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-title-1 text-foreground">Progress</h1>
      <ExamCategories supabase={supabase} userId={user.id} />
    </div>
  );
}
