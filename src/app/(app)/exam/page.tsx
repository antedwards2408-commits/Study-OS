import { ClipboardCheck, Repeat, Stethoscope, Timer } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  getCategoryMastery,
  getExamBySlug,
  getExamCategories,
  getExamProfile,
} from "@/lib/exam/queries";
import { NCLEX_RN_CATEGORIES, NCLEX_RN_EXAM_ID } from "@/lib/exam/constants";
import { computeReadiness, type MasteryInput } from "@/lib/exam/readiness";
import { buildDailyPlan } from "@/lib/exam/planner";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import { ReadinessGauge } from "@/components/exam/home/readiness-gauge";
import { CountdownCard } from "@/components/exam/home/countdown-card";
import { PlanCard } from "@/components/exam/home/plan-card";
import { CategoryMastery } from "@/components/exam/home/category-mastery";
import { TrendSparkline } from "@/components/exam/home/trend-sparkline";
import { OnboardingForm } from "@/components/exam/home/onboarding-form";
import { ContinueSessionCard } from "@/components/exam/home/continue-session-card";

const DEFAULT_MINUTES_PER_DAY = 60;

// Student's NCLEX-RN home. Dynamic, per-user Server Component: every number
// here is read fresh on each request (RLS scopes every query to the user).
export default async function ExamHomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <EmptyState
        title="Sign in to start your NCLEX prep"
        description="Your readiness estimate and daily plan live here once you're signed in."
      />
    );
  }

  const profile = await getExamProfile(supabase, user.id);

  if (!profile) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">NCLEX-RN prep</p>
          <h1 className="text-2xl font-semibold text-foreground mt-1">Let&apos;s set up your plan</h1>
          <p className="text-sm text-muted mt-1">
            Three quick questions. We use them to pace a daily plan to your exam date and track how
            ready you are.
          </p>
        </div>
        <Card className="transition-[opacity,transform] duration-500 starting:opacity-0 starting:translate-y-2 motion-reduce:transition-none">
          <OnboardingForm />
        </Card>
      </div>
    );
  }

  const examId = profile.exam_id || NCLEX_RN_EXAM_ID;
  const nowIso = new Date().toISOString();

  const [exam, categoriesFromDb, masteryRows, dueCountRes, snapshotsRes, openSessionsRes] = await Promise.all([
    getExamBySlug(supabase),
    getExamCategories(supabase, examId),
    getCategoryMastery(supabase, user.id),
    supabase
      .from("review_queue")
      .select("question_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .lte("due_at", nowIso),
    supabase
      .from("readiness_snapshots")
      .select("probability, low, high, created_at")
      .eq("user_id", user.id)
      .eq("exam_id", examId)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("exam_sessions")
      .select("id, mode, started_at")
      .eq("user_id", user.id)
      .is("finished_at", null)
      .order("started_at", { ascending: false })
      .limit(3),
  ]);

  const passingAbility = exam?.passing_ability ?? 0;
  const categories =
    categoriesFromDb.length > 0
      ? categoriesFromDb.map((c) => ({ id: c.id, name: c.name, weight: c.weight }))
      : NCLEX_RN_CATEGORIES.map((c) => ({ id: c.id, name: c.name, weight: c.weight }));

  const masteryByCategory = new Map(masteryRows.map((m) => [m.category_id, m]));
  const mastery: MasteryInput[] = categories.map((c) => {
    const row = masteryByCategory.get(c.id);
    return {
      categoryId: c.id,
      ability: row?.ability ?? 0,
      uncertainty: row?.uncertainty ?? 1,
      attemptsCount: row?.attempts_count ?? 0,
    };
  });
  const weights: Record<string, number> = Object.fromEntries(categories.map((c) => [c.id, c.weight]));
  const categoryNames: Record<string, string> = Object.fromEntries(
    categories.map((c) => [c.id, c.name]),
  );

  const readiness = computeReadiness({ mastery, weights, passingAbility });

  const dueReviewCount = dueCountRes.count ?? 0;
  const minutesPerDay = profile.minutes_per_day ?? DEFAULT_MINUTES_PER_DAY;
  const today = new Date();
  // exam_profiles.time_zone arrives with migration 0004; read it defensively
  // until the generated row type includes it.
  const timeZone = (profile as typeof profile & { time_zone?: string | null }).time_zone ?? undefined;
  const plan = buildDailyPlan({
    examDate: profile.exam_date,
    minutesPerDay,
    mastery,
    weights,
    categoryNames,
    dueReviewCount,
    today,
    timeZone,
  });

  const snapshots = (snapshotsRes.data ?? []).map((s) => ({
    probability: s.probability,
    low: s.low,
    high: s.high,
    createdAt: s.created_at,
  }));

  const masteryViews = categories.map((c) => {
    const row = masteryByCategory.get(c.id);
    return {
      categoryId: c.id,
      name: c.name,
      weight: c.weight,
      ability: row?.ability ?? 0,
      uncertainty: row?.uncertainty ?? 1,
      attemptsCount: row?.attempts_count ?? 0,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">NCLEX-RN prep</p>
          <h1 className="text-xl font-semibold text-foreground mt-1">Your exam home</h1>
          <p className="text-sm text-muted mt-1">
            Today&apos;s plan, how ready you are, and where to focus next.
          </p>
        </div>
        {dueReviewCount > 0 && (
          <LinkButton href="/exam/review" variant="secondary" size="sm">
            <Repeat className="h-4 w-4" /> {dueReviewCount} mistake{dueReviewCount === 1 ? "" : "s"} to review
          </LinkButton>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ReadinessGauge readiness={readiness} />
        </div>
        <CountdownCard
          examDate={profile.exam_date}
          daysLeft={plan.daysLeft}
          phase={plan.phase}
          minutesPerDay={minutesPerDay}
        />
      </div>

      <ContinueSessionCard
        sessions={(openSessionsRes.data ?? []).map((s) => ({
          id: s.id,
          mode: s.mode,
          startedAt: s.started_at,
        }))}
      />

      <PlanCard blocks={plan.blocks} totalMinutes={plan.totalMinutes} />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <CategoryMastery rows={masteryViews} passingAbility={passingAbility} />
        </div>
        <div className="lg:col-span-2 flex flex-col gap-4">
          <TrendSparkline points={snapshots} />
          <Card>
            <CardHeader title="Test yourself" description="Full-length checks of where you stand." />
            <div className="flex flex-col gap-2">
              <LinkButton href="/exam/diagnostic" variant="secondary" className="justify-start">
                <Stethoscope className="h-4 w-4" /> Diagnostic assessment
              </LinkButton>
              <LinkButton href="/exam/simulation" variant="secondary" className="justify-start">
                <Timer className="h-4 w-4" /> Full exam simulation
              </LinkButton>
              <LinkButton href="/exam/review" variant="ghost" className="justify-start">
                <ClipboardCheck className="h-4 w-4" /> Mistake review
                {dueReviewCount > 0 ? ` (${dueReviewCount} due)` : ""}
              </LinkButton>
            </div>
          </Card>
        </div>
      </div>

      <Card>
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground">
            Plan settings
            <span className="text-xs font-normal text-muted group-open:hidden">Exam date, daily minutes, country</span>
          </summary>
          <div className="mt-4">
            <OnboardingForm
              compact
              submitLabel="Save settings"
              defaults={{
                examDate: profile.exam_date,
                minutesPerDay: profile.minutes_per_day,
                countryCode: profile.country_code,
              }}
            />
          </div>
        </details>
      </Card>
    </div>
  );
}
