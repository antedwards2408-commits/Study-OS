import { cache } from "react";
import type { createClient } from "@/lib/supabase/server";
import { CIVICS_2025, testByExamId } from "@/lib/exam/civics";
import { getCategoryMastery, getExamProfile } from "@/lib/exam/queries";
import { FEW_ANSWERS, passingAbility } from "@/lib/exam/readiness";
import { CategoryMastery, categoryStatus, weakestFirst } from "@/components/exam/home/category-mastery";
import { abilityToPercent } from "@/components/exam/home/format";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Kept for the page, which starts it before it shows anything. */
export const loadCategories = cache(async (supabase: Client, userId: string) => {
  const [profile, mastery] = await Promise.all([
    getExamProfile(supabase, userId),
    getCategoryMastery(supabase, userId),
  ]);
  const chosen = testByExamId(profile?.exam_id);
  const test = chosen ?? CIVICS_2025;
  const byTopic = new Map(mastery.map((m) => [m.category_id, m]));
  return {
    hasProfile: chosen !== null,
    passingAbility: passingAbility(test),
    rows: test.topics.map((t) => {
      const row = byTopic.get(t.id);
      return {
        categoryId: t.id,
        name: t.name,
        domain: t.domain,
        weight: t.weight,
        ability: row?.ability ?? 0,
        uncertainty: row?.uncertainty ?? 1,
        attemptsCount: row?.attempts_count ?? 0,
      };
    }),
  };
});

/** The weakest topic with one way to work on it, then all of them. */
export async function ExamCategories({ supabase, userId }: { supabase: Client; userId: string }) {
  const t = await getT();
  // Show a message rather than the error page if the exam tables can't be read.
  const data = await loadCategories(supabase, userId).catch((err) => {
    console.error("[progress] exam categories failed", err);
    return null;
  });
  if (!data) {
    return <p className="text-body text-muted">{t("We couldn't load your topics. Reload to try again.")}</p>;
  }

  const { rows, passingAbility: passing, hasProfile } = data;
  const weakest = weakestFirst(rows)[0];
  const started = weakest !== undefined && weakest.attemptsCount > 0;

  if (!started) {
    return (
      <>
        <Card>
          <h2 className="text-title-2 text-foreground">{t("No results yet")}</h2>
          <p className="mt-1 text-body text-muted">
            {t("Answer a few questions and your weakest topic shows up here.")}
          </p>
          <LinkButton href={hasProfile ? "/exam/diagnostic" : "/exam"} className="mt-6">
            {hasProfile ? t("Take the diagnostic") : t("Set up your plan")}
          </LinkButton>
        </Card>
        {hasProfile && <CategoryMastery rows={rows} passingAbility={passing} />}
      </>
    );
  }

  const status = categoryStatus(abilityToPercent(weakest.ability, passing), weakest.attemptsCount);
  const answered = weakest.attemptsCount === 1
    ? t("1 question")
    : t("{count} questions", { count: weakest.attemptsCount });

  return (
    <>
      <Card className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-small text-muted">{t("Weakest topic")}</p>
          <h2 className="mt-1 text-title-2 text-foreground">{t(weakest.name)}</h2>
          <p className="mt-1 text-body text-muted">
            {t.rich("{value}, based on {answered}.", {
              value: <span className={cn("font-medium", status.text)}>{t(status.label)}</span>,
              answered,
            })}
            {weakest.attemptsCount < FEW_ANSWERS && t(" That's few, so this may change.")}
          </p>
        </div>
        <StartSessionButton mode="practice" categoryId={weakest.categoryId}>
          {t("Practice this")}
        </StartSessionButton>
      </Card>
      <div className="mt-4">
        <CategoryMastery rows={rows} passingAbility={passing} order="weakest" />
      </div>
    </>
  );
}
