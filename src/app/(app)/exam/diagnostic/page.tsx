import { LinkButton } from "@/components/ui/button";
import { SessionIntro } from "@/components/exam/session-intro";
import { StartSessionButton } from "@/components/exam/start-session-button";
import { requireFullAccess } from "@/lib/billing/gate";
import { DIAGNOSTIC_LENGTH } from "@/lib/exam/constants";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Diagnostic");

const FACTS = [
  { term: "No time limit", detail: "Leave whenever you need to. Submitted answers are saved." },
  {
    term: "Results at the end",
    detail: "Answers are final, and you see what was correct once you finish.",
  },
];

export default async function DiagnosticIntroPage() {
  const t = await getT();
  await requireFullAccess();

  return (
    <SessionIntro
      title={t("Diagnostic")}
      lead={t("Find out where you stand against the passing standard, and which topics to work on first.")}
      facts={[
        { term: t("{count} questions", { count: DIAGNOSTIC_LENGTH }), detail: "Official questions from all over the list, one at a time." },
        ...FACTS,
      ]}
      actions={
        <>
          <StartSessionButton mode="diagnostic">{t("Start diagnostic")}</StartSessionButton>
          <LinkButton href="/exam" variant="ghost">
            {t("Not now")}
          </LinkButton>
        </>
      }
    />
  );
}
