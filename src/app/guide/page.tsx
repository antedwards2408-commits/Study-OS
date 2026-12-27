import { PageTop } from "@/components/ui/page-top";
import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell/app-shell";
import { Meaning } from "@/components/exam/help-language";
import { HearButton } from "@/components/exam/speech";
import { BringList } from "@/components/guide/bring-list";
import { Sources } from "@/components/guide/sources";
import { PublicPage } from "@/components/public/public-page";
import { LinkButton } from "@/components/ui/button";
import { Section } from "@/components/ui/list";
import { AFTER, IN_THE_ROOM, TROUBLE, type GuideStep } from "@/lib/guide";
import { getT } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/site";
import { getSessionUser } from "@/lib/supabase/session-user";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: `${t("US citizenship interview: what to bring and what happens")} - PassN400`,
    description: t("What to bring, what happens in the room and what comes after. All of it is from USCIS, with links to the pages it is from."),
    alternates: { canonical: `${siteUrl()}/guide` },
  };
}

async function Steps({ steps, numbered = false }: { steps: readonly GuideStep[]; numbered?: boolean }) {
  const t = await getT();
  return (
    <>
      <ol className="divide-y divide-border border-y border-border">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-4 py-4">
            {numbered && (
              <span className="w-6 shrink-0 font-mono text-body tabular-nums text-muted" aria-hidden>
                {i + 1}
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-body font-medium text-foreground">{t(step.title)}</h3>
              <p className="mt-1 text-body text-muted">{t(step.text)}</p>
              {step.says && (
                <div className="mt-3 border-s-2 border-border ps-4">
                  <p className="text-small text-muted">{t("The officer says")}</p>
                  <p lang="en" dir="ltr" className="text-body text-foreground">{step.says}</p>
                  <Meaning text={step.says} className="mt-1" />
                  <HearButton text={step.says} label={t("Hear it")} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <Sources of={steps} />
    </>
  );
}

/** Free for everyone, also without an account. People who are signed in keep the app's menu around it. */
export default async function GuidePage() {
  const user = await getSessionUser();
  const guide = <Guide userId={user?.id ?? null} />;
  return user ? <AppShell>{guide}</AppShell> : <PublicPage>{guide}</PublicPage>;
}

async function Guide({ userId }: { userId: string | null }) {
  const t = await getT();
  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <PageTop title={userId ? t("Interview day") : t("US citizenship interview: what to bring and what happens")} picture="papers">
        <p className="mt-2 text-body text-muted">
          {t("What to bring, what happens in the room and what comes after. All of it is from USCIS, with links to the pages it is from.")}
        </p>
        <p className="mt-4 rounded-2xl bg-warning-soft p-4 text-body text-foreground">
          {t("Your appointment notice comes first. If it asks for something else, follow the notice.")}
        </p>
      </PageTop>

      <Section title={t("What to bring")} description={t("Tick off what you have packed. USCIS can ask for other papers too.")}>
        <BringList userId={userId} />
      </Section>

      <Section title={t("In the room")} description={t("Usually one officer and one visit. The order can be different.")}>
        <Steps steps={IN_THE_ROOM} numbered />
        <div className="mt-6 flex flex-wrap gap-3">
          <LinkButton href={userId ? "/interview" : "/sign-up?next=/interview"}>{t("Practice with the mock interview")}</LinkButton>
          {!userId && (
            <LinkButton href="/try" variant="secondary">
              {t("Try 5 questions")}
            </LinkButton>
          )}
        </div>
      </Section>

      <Section title={t("After the interview")}>
        <Steps steps={AFTER} />
      </Section>

      <Section title={t("If something comes up")}>
        <Steps steps={TROUBLE} />
      </Section>

      <p className="text-small text-muted">
        {t("Checked against the USCIS pages on {date}. PassN400 is not part of USCIS, and this is not legal advice. If you were ever arrested, or you are not sure about an answer on your form, talk to an immigration lawyer or accredited representative before your interview.", {
          date: new Date("2026-12-25T00:00:00Z").toLocaleDateString(t.locale, { dateStyle: "long", timeZone: "UTC" }),
        })}
      </p>
    </div>
  );
}
