import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Section, TextLink } from "@/components/ui/list";
import { daysLeft, planName } from "@/components/billing/plan-label";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ShareButtons } from "@/components/share-buttons";
import { getOwnGroups } from "@/lib/groups";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getPaidWindow } from "@/lib/billing/access";
import { isFreePass, lastFreeDay } from "@/lib/billing/free-days";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Billing");

function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default async function BillingPage() {
  const t = await getT();
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const [access, groups] = await Promise.all([getPaidWindow(supabase, user.id), getOwnGroups(user.id)]);
  const remaining = daysLeft(access.endsAt);

  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <div>
        <h1 className="text-title-1 text-foreground">{t("Billing")}</h1>
        <Card className="mt-6">
          <h2 className="text-title-3 text-foreground">{t(planName(access.plan))}</h2>
          {access.isPaid ? (
            <>
              {remaining !== null && (
                <p className="mt-4 flex items-baseline gap-3 text-foreground">
                  <span className="font-mono text-metric tabular-nums">{remaining}</span>
                  <span className="text-body text-muted">{remaining === 1 ? t("day left") : t("days left")}</span>
                </p>
              )}
              <p className="mt-2 text-body text-muted">
                {isFreePass(access.endsAt)
                  ? t("Everything is free for everyone through {date}.", { date: lastFreeDay(t.locale) })
                  : access.endsAt
                  ? t("Every question and every practice test, until {date}. You won't be charged again.", {
                      date: formatDate(access.endsAt, t.locale),
                    })
                  : t("Every question and every practice test, with no end date. You won't be charged again.")}
              </p>
            </>
          ) : (
            <p className="mt-2 text-body text-muted">
              {t("Practice test 1 with its results, and one mock interview. The interview day guide is free too. Everything else comes with full access.")}
            </p>
          )}
        </Card>
      </div>

      {!(access.isPaid && access.endsAt === null) && (
        <Section title={t("Full access")} description={t("Every question, every practice test, mock interviews and the tutor, for the 2025 and the 2008 test.")}>
          <div className="border-t border-border pt-6">
            <CheckoutButton size="md" next="/billing">
              {t("Get full access for ${usd}", { usd: FULL_ACCESS.usd })}
            </CheckoutButton>
            <p className="mt-3 text-body text-muted">
              {t("One payment, no subscription.")}
            </p>
            <TextLink href="/pricing">{t("See what you get")}</TextLink>
          </div>
        </Section>
      )}

      {groups.map((group) => (
        <Section key={group.id} title={group.name} description={t("The group you paid for.")}>
          <div className="border-t border-border pt-6">
            {group.closed ? (
              <p className="text-body text-muted">{t("This group was refunded. Its link doesn't work any more.")}</p>
            ) : (
              <>
                <p className="text-body text-foreground">
                  {t("{used} of {seats} places taken", { used: group.used, seats: group.seats })}
                </p>
                <ProgressBar className="mt-3 max-w-md" value={(group.used / group.seats) * 100} label={t("Places taken")} />
                <p className="mt-6 mb-4 text-body text-muted">
                  {t("Send this link to your people. Everyone who opens it, signs in and joins gets full access, until all places are taken. Open it yourself if you want a place too.")}
                </p>
                <ShareButtons url={group.link} text={t("Practice for the US citizenship test with full access, paid by {name}:", { name: group.name })} />
              </>
            )}
          </div>
        </Section>
      ))}

      <Section title={t("Refunds")}>
        <div className="border-t border-border pt-4">
          <p className="text-body text-muted">{t("Not satisfied? You get a full refund.")}</p>
          <TextLink href="/refunds">{t("How refunds work")}</TextLink>
        </div>
      </Section>

      <Section title={t("Receipts")}>
        <p className="border-t border-border pt-4 text-body text-muted">
          {t("Paddle, our payment provider, emails you a receipt after each purchase. If you can't find it, look in your spam folder.")}
        </p>
      </Section>
    </div>
  );
}
