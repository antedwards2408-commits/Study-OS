import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Section, TextLink } from "@/components/ui/list";
import { daysLeft, planName } from "@/components/billing/plan-label";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getPaidWindow } from "@/lib/billing/access";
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

  const access = await getPaidWindow(supabase, user.id);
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
                {access.endsAt
                  ? t("Every question and every practice test, until {date}. You won't be charged again.", {
                      date: formatDate(access.endsAt, t.locale),
                    })
                  : t("Every question and every practice test, with no end date. You won't be charged again.")}
              </p>
            </>
          ) : (
            <p className="mt-2 text-body text-muted">
              {t("Practice test 1 with its results. Everything else comes with full access.")}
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

      <Section title={t("Receipts")}>
        <p className="border-t border-border pt-4 text-body text-muted">
          {t("Paddle, our payment provider, emails you a receipt after each purchase. If you can't find it, look in your spam folder.")}
        </p>
      </Section>
    </div>
  );
}
