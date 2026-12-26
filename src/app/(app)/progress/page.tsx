import { readWithFullAccess } from "@/lib/billing/gate";
import { ExamCategories, loadCategories } from "@/components/progress/exam-categories";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Progress");

export default async function ProgressPage() {
  const t = await getT();
  const { user, supabase } = await readWithFullAccess((user, supabase) => loadCategories(supabase, user.id));

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-title-1 text-foreground">{t("Progress")}</h1>
      <ExamCategories supabase={supabase} userId={user.id} />
    </div>
  );
}
