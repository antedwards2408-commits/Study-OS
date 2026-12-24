import type { createClient } from "@/lib/supabase/server";
import { NCLEX_RN_CATEGORIES, NCLEX_RN_EXAM_ID } from "@/lib/exam/constants";
import { getCategoryMastery, getExamBySlug, getExamCategories, getExamProfile } from "@/lib/exam/queries";
import { COVERAGE_MIN_ATTEMPTS } from "@/lib/exam/readiness";
import { CategoryMastery, categoryStatus, weakestFirst } from "@/components/exam/home/category-mastery";
import { abilityToPercent } from "@/components/exam/home/format";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Client = Awaited<ReturnType<typeof createClient>>;

async function load(supabase: Client, userId: string) {
  const [profile, exam] = await Promise.all([getExamProfile(supabase, userId), getExamBySlug(supabase)]);
  const [fromDb, mastery] = await Promise.all([
    getExamCategories(supabase, profile?.exam_id || NCLEX_RN_EXAM_ID),
    getCategoryMastery(supabase, userId),
  ]);
  const byCategory = new Map(mastery.map((m) => [m.category_id, m]));
  const categories = fromDb.length > 0 ? fromDb : NCLEX_RN_CATEGORIES;
  return {
    hasProfile: profile !== null,
    passingAbility: exam?.passing_ability ?? 0,
    rows: categories.map((c) => {
      const row = byCategory.get(c.id);
      return {
        categoryId: c.id,
        name: c.name,
        weight: c.weight,
        ability: row?.ability ?? 0,
        uncertainty: row?.uncertainty ?? 1,
        attemptsCount: row?.attempts_count ?? 0,
      };
    }),
  };
}

/** The weakest NCLEX category with one way to work on it, then all eight. */
export async function ExamCategories({ supabase, userId }: { supabase: Client; userId: string }) {
  // Show a message rather than the error page if the exam tables can't be read.
  const data = await load(supabase, userId).catch((err) => {
    console.error("[progress] exam categories failed", err);
    return null;
  });
  if (!data) {
    return <p className="text-body text-muted">We couldn&apos;t load your exam categories. Reload to try again.</p>;
  }

  const { rows, passingAbility, hasProfile } = data;
  const weakest = weakestFirst(rows)[0];
  const started = weakest !== undefined && weakest.attemptsCount > 0;

  if (!started) {
    return (
      <>
        <Card>
          <h2 className="text-title-2 text-foreground">No category results yet</h2>
          <p className="mt-1 text-body text-muted">
            Answer a few exam questions and your weakest category shows up here.
          </p>
          <LinkButton href={hasProfile ? "/exam/diagnostic" : "/exam"} className="mt-6">
            {hasProfile ? "Take the diagnostic" : "Set up your plan"}
          </LinkButton>
        </Card>
        {hasProfile && <CategoryMastery rows={rows} passingAbility={passingAbility} />}
      </>
    );
  }

  const status = categoryStatus(abilityToPercent(weakest.ability, passingAbility), weakest.attemptsCount);
  const answered = `${weakest.attemptsCount} ${weakest.attemptsCount === 1 ? "answer" : "answers"}`;

  return (
    <>
      <Card className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-small text-muted">Weakest category</p>
          <h2 className="mt-1 text-title-2 text-foreground">{weakest.name}</h2>
          <p className="mt-1 text-body text-muted">
            <span className={cn("font-medium", status.text)}>{status.label}</span>, from {answered}.
            {weakest.attemptsCount < COVERAGE_MIN_ATTEMPTS && " That's few, so this may change."}
          </p>
        </div>
        <StartSessionButton mode="practice" categoryId={weakest.categoryId}>
          Practice this
        </StartSessionButton>
      </Card>
      <div className="mt-4">
        <CategoryMastery rows={rows} passingAbility={passingAbility} order="weakest" />
      </div>
    </>
  );
}
