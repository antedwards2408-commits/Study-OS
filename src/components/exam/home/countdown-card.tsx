import { PageTop } from "@/components/ui/page-top";
import { PartyPopper } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { formatExamDate } from "./format";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

export type PlanPhase = "foundation" | "build" | "sharpen" | "final_week";

const PHASES: Record<PlanPhase, { label: string; hint: string }> = {
  foundation: { label: "Foundation", hint: "a first look at every topic." },
  build: { label: "Build", hint: "your weakest topics first, with regular review of the rest." },
  sharpen: { label: "Sharpen", hint: "mixed sets and practice tests." },
  final_week: { label: "Final week", hint: "light review, confidence and rest." },
};

function headline(daysLeft: number | null, t: T): string {
  if (daysLeft === null) return t("Your study plan");
  if (daysLeft < 0) return t("Your interview date has passed");
  if (daysLeft === 0) return t("Your interview is today");
  return daysLeft === 1
    ? t("1 day until your interview")
    : t("{days} days until your interview", { days: daysLeft });
}

/** Page title of the exam home: the countdown, the date and the study phase. */
export async function CountdownHeader({
  examDate,
  daysLeft,
  phase,
}: {
  examDate: string | null;
  daysLeft: number | null;
  phase: PlanPhase;
}) {
  const t = await getT();
  const phaseInfo = PHASES[phase];
  const upcoming = examDate !== null && daysLeft !== null && daysLeft >= 0;

  return (
    <PageTop title={headline(daysLeft, t)} picture="tiles">
      <p className="mt-2 max-w-prose text-body text-muted">
        {upcoming ? (
          <>
            {t("{value}. {label} phase: {hint}", {
              value: formatExamDate(examDate, t.locale),
              label: t(phaseInfo.label),
              hint: t(phaseInfo.hint),
            })}
          </>
        ) : (
          <>
            {daysLeft === null
              ? t("Add your interview date and we'll pace the plan to it. ")
              : t("Set a new date to keep your plan on track. ")}
            {/* Plain anchor: native fragment navigation, no route change. */}
            <a href="#examDate" className="text-brand-text underline underline-offset-4">
              {t("Set interview date")}
            </a>
          </>
        )}
      </p>
      {daysLeft !== null && daysLeft <= 0 && (
        <LinkButton href="/passed" variant="secondary" className="mt-4">
          <PartyPopper className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          {t("I passed!")}
        </LinkButton>
      )}
    </PageTop>
  );
}
