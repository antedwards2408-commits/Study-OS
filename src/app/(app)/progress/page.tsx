import { createClient } from "@/lib/supabase/server";
import { requireFullAccess } from "@/lib/billing/gate";
import { ExamCategories } from "@/components/progress/exam-categories";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Progress");

export default async function ProgressPage() {
  const t = await getT();
  const user = await requireFullAccess();
  const supabase = await createClient();

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-title-1 text-foreground">{t("Progress")}</h1>
      <ExamCategories supabase={supabase} userId={user.id} />
    </div>
  );
}
