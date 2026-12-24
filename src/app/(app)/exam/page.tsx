import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getCategoryMastery, getExamProfile, getWithheldQuestionIds } from "@/lib/exam/queries";
import { questionRange, testByExamId, topicWeights } from "@/lib/exam/civics";
import { computeReadiness, passingAbility, type MasteryInput } from "@/lib/exam/readiness";
import { buildDailyPlan } from "@/lib/exam/planner";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ReadinessGauge } from "@/components/exam/home/readiness-gauge";
import { CountdownHeader } from "@/components/exam/home/countdown-card";
import { PlanCard } from "@/components/exam/home/plan-card";
import { CategoryMastery } from "@/components/exam/home/category-mastery";
import { TrendSparkline } from "@/components/exam/home/trend-sparkline";
import { OnboardingForm } from "@/components/exam/home/onboarding-form";
import { PlanSettings } from "@/components/exam/home/plan-settings";
import { ContinueSessionCard } from "@/components/exam/home/continue-session-card";
import { TimeZoneSync } from "@/components/exam/home/time-zone-sync";

const DEFAULT_MINUTES_PER_DAY = 20;
/** Keeps the "not in" list valid when it would be empty. */
const NO_ID = "00000000-0000-0000-0000-000000000000";

// Study home for the civics test. Dynamic, per-user Server Component: every number
// here is read fresh on each request (RLS scopes every query to the user).
export default async function ExamHomePage() {
  const supabase = await createClient();
  const user = await getSessionUser();

  if (!user) {
    return (
      <EmptyState
        title="Sign in to start preparing"
        description="Your readiness estimate and daily plan live here once you're signed in."
      />
    );
  }

  // A profile for an exam the app no longer offers counts as no profile.
  const profile = await getExamProfile(supabase, user.id);
  const test = testByExamId(profile?.exam_id);
  if (!profile || !test) {
    return (
      <div className="max-w-xl">
        <h1 className="text-title-1 text-foreground">Let&apos;s set up your plan</h1>
        <p className="mt-2 mb-8 text-body text-muted">
          Three quick questions. We use them to pick the right test, pace a daily plan to your
          interview and track how ready you are.
        </p>
        <Card>
          <OnboardingForm />
        </Card>
      </div>
    );
  }

  const [firstId, lastId] = questionRange(test);
  const [masteryRows, dueCountRes, snapshotsRes, openSessionsRes] = await Promise.all([
    getCategoryMastery(supabase, user.id),
    getWithheldQuestionIds(supabase, user.id).then((withheld) =>
      supabase
        .from("review_queue")
        .select("question_id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .gte("question_id", firstId)
        .lte("question_id", lastId)
        .lte("due_at", new Date().toISOString())
        .not("question_id", "in", `(${[NO_ID, ...withheld].join(",")})`),
    ),
    supabase
      .from("readiness_snapshots")
      .select("probability, low, high, created_at")
      .eq("user_id", user.id)
      .eq("exam_id", test.examId)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("exam_sessions")
      .select("id, mode, started_at")
      .eq("user_id", user.id)
      .eq("exam_id", test.examId)
      .is("finished_at", null)
      .order("started_at", { ascending: false })
      .limit(3),
  ]);

  const masteryByTopic = new Map(masteryRows.map((m) => [m.category_id, m]));
  const mastery: MasteryInput[] = test.topics.map((t) => {
    const row = masteryByTopic.get(t.id);
    return {
      categoryId: t.id,
      ability: row?.ability ?? 0,
      uncertainty: row?.uncertainty ?? 1,
      attemptsCount: row?.attempts_count ?? 0,
    };
  });
  const weights = topicWeights(test);
  const readiness = computeReadiness({ mastery, weights, rules: test });

  const dueReviewCount = dueCountRes.count ?? 0;
  const minutesPerDay = profile.minutes_per_day ?? DEFAULT_MINUTES_PER_DAY;
  const today = new Date();
  const timeZone = profile.time_zone ?? undefined;
  const plan = buildDailyPlan({
    examDate: profile.exam_date,
    minutesPerDay,
    mastery,
    weights,
    rules: test,
    categoryNames: Object.fromEntries(test.topics.map((t) => [t.id, t.name])),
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

  const masteryViews = test.topics.map((t, i) => ({ ...mastery[i], name: t.name, domain: t.domain, weight: t.weight }));

  const openSessions = (openSessionsRes.data ?? []).map((s) => ({
    id: s.id,
    mode: s.mode,
    startedAt: s.started_at,
  }));

  const checks = [
    { href: "/practice-exams", label: "Practice exams", count: 0 },
    { href: "/interview", label: "Mock interview", count: 0 },
    { href: "/english", label: "Reading and writing", count: 0 },
    { href: "/exam/diagnostic", label: "Diagnostic", count: 0 },
    { href: "/exam/review", label: "Mistake review", count: dueReviewCount },
  ];

  return (
    <div className="flex flex-col gap-8">
      <TimeZoneSync storedTimeZone={profile.time_zone} />
      <CountdownHeader examDate={profile.exam_date} daysLeft={plan.daysLeft} phase={plan.phase} />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col gap-4">
          <ContinueSessionCard sessions={openSessions} />
          <PlanCard
            blocks={plan.blocks}
            totalMinutes={plan.totalMinutes}
            hasOpenSession={openSessions.length > 0}
          />
        </div>
        <ReadinessGauge readiness={readiness}>
          <TrendSparkline points={snapshots} />
        </ReadinessGauge>
      </div>

      <div className="mt-8 grid items-start gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <CategoryMastery rows={masteryViews} passingAbility={passingAbility(test)} />
        <section aria-labelledby="test-yourself-title">
          <h2 id="test-yourself-title" className="text-title-2 text-foreground">
            Test yourself
          </h2>
          <p className="mt-1 text-body text-muted">Longer checks of where you stand.</p>
          <ul className="mt-4 border-b border-border">
            {checks.map((check) => (
              <li key={check.href} className="border-t border-border">
                <Link
                  href={check.href}
                  className="press group flex min-h-14 items-center justify-between gap-4 py-3 text-body text-foreground hover:text-brand-text"
                >
                  {check.label}
                  <span className="flex items-center gap-2 text-muted">
                    {check.count > 0 && (
                      <span className="font-mono text-small tabular-nums">{check.count} due</span>
                    )}
                    <ChevronRight className="nudge h-5 w-5" strokeWidth={1.5} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Open by default while there is no upcoming date to plan towards. */}
      <PlanSettings defaultOpen={plan.daysLeft === null || plan.daysLeft < 0}>
        <OnboardingForm
          compact
          submitLabel="Save settings"
          defaults={{
            examDate: profile.exam_date,
            minutesPerDay: profile.minutes_per_day,
            version: test.version,
          }}
        />
      </PlanSettings>
    </div>
  );
}
