import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { readWithFullAccess } from "@/lib/billing/gate";
import { getCategoryMastery, getExamProfile, getWithheldQuestionIds } from "@/lib/exam/queries";
import { questionRange, testByExamId, topicWeights } from "@/lib/exam/civics";
import { computeReadiness, passingAbility, type MasteryInput } from "@/lib/exam/readiness";
import { buildDailyPlan } from "@/lib/exam/planner";
import { Card } from "@/components/ui/card";
import { ReadinessGauge } from "@/components/exam/home/readiness-gauge";
import { CountdownHeader } from "@/components/exam/home/countdown-card";
import { PlanCard } from "@/components/exam/home/plan-card";
import { CategoryMastery } from "@/components/exam/home/category-mastery";
import { TrendSparkline } from "@/components/exam/home/trend-sparkline";
import { OnboardingForm } from "@/components/exam/home/onboarding-form";
import { PlanSettings } from "@/components/exam/home/plan-settings";
import { ContinueSessionCard } from "@/components/exam/home/continue-session-card";
import { TimeZoneSync } from "@/components/exam/home/time-zone-sync";
import { getT } from "@/lib/i18n/server";

const DEFAULT_MINUTES_PER_DAY = 20;
/** Keeps the "not in" list valid when it would be empty. */
const NO_ID = "00000000-0000-0000-0000-000000000000";

// Study home for the civics test. Dynamic, per-user Server Component: every number
// here is read fresh on each request (RLS scopes every query to the user).
export default async function ExamHomePage() {
  const t = await getT();
  const {
    user,
    supabase,
    data: [profile, masteryRows, withheld],
  } = await readWithFullAccess((user, supabase) =>
    Promise.all([
      getExamProfile(supabase, user.id),
      getCategoryMastery(supabase, user.id),
      getWithheldQuestionIds(supabase, user.id),
    ]),
  );

  // A profile for an exam the app no longer offers counts as no profile.
  const test = testByExamId(profile?.exam_id);
  // Neither does one with only a test version, picked on the practice tests page before paying.
  if (!profile || !test || (profile.exam_date === null && profile.minutes_per_day === null)) {
    return (
      <div className="max-w-xl">
        <h1 className="text-title-1 text-foreground">{t("Let's set up your plan")}</h1>
        <p className="mt-2 mb-8 text-body text-muted">
          {t("Three quick questions. We use them to pick the right test, pace a daily plan to your interview and track how ready you are.")}
        </p>
        <Card>
          <OnboardingForm defaults={test ? { examDate: null, minutesPerDay: null, version: test.version } : undefined} />
        </Card>
      </div>
    );
  }

  const [firstId, lastId] = questionRange(test);
  const [dueCountRes, snapshotsRes, openSessionsRes] = await Promise.all([
    supabase
      .from("review_queue")
      .select("question_id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("question_id", firstId)
      .lte("question_id", lastId)
      .lte("due_at", new Date().toISOString())
      .not("question_id", "in", `(${[NO_ID, ...withheld].join(",")})`),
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
    { href: "/practice-tests", label: "Practice tests", count: 0 },
    { href: "/interview", label: "Mock interview", count: 0 },
    { href: "/listen", label: "Listen", count: 0 },
    { href: "/english", label: "Reading and writing", count: 0 },
    { href: "/words", label: "N-400 words", count: 0 },
    { href: "/guide", label: "Interview day", count: 0 },
    { href: "/exam/diagnostic", label: "Diagnostic", count: 0 },
    { href: "/exam/review", label: "Mistake review", count: dueReviewCount },
  ];

  return (
    <div className="flex flex-col gap-8">
      <TimeZoneSync storedTimeZone={profile.time_zone} />
      <CountdownHeader examDate={profile.exam_date} daysLeft={plan.daysLeft} phase={plan.phase} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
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

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <CategoryMastery rows={masteryViews} passingAbility={passingAbility(test)} />
        <section aria-labelledby="test-yourself-title">
          <h2 id="test-yourself-title" className="text-title-2 text-foreground">
            {t("Test yourself")}
          </h2>
          <p className="mt-1 text-body text-muted">{t("Longer checks of where you stand.")}</p>
          <ul className="mt-4 border-b border-border">
            {checks.map((check) => (
              <li key={check.href} className="border-t border-border">
                <Link
                  href={check.href}
                  className="press group flex min-h-14 items-center justify-between gap-4 py-3 text-body text-foreground hover:text-brand-text"
                >
                  {t(check.label)}
                  <span className="flex items-center gap-2 text-muted">
                    {check.count > 0 && (
                      <span className="font-mono text-small tabular-nums">{t("{count} due", { count: check.count })}</span>
                    )}
                    <ChevronRight className="rtl:rotate-180 nudge h-5 w-5" strokeWidth={1.5} aria-hidden />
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
