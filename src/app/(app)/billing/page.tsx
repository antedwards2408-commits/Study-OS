import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { RowList, Section, TextLink } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress-bar";
import { daysLeft, planName } from "@/components/billing/plan-label";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getAccess } from "@/lib/billing/access";
import { PLANS, countryFromHeaders, priceFor } from "@/lib/billing/pricing";

export const metadata: Metadata = {
  title: "Billing - StudyOS",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default async function BillingPage() {
  const supabase = await createClient();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const [access, h] = await Promise.all([getAccess(supabase, user.id), headers()]);
  const country = countryFromHeaders(h);
  const paidPlans = PLANS.filter((p) => p.id !== "free");
  const remaining = daysLeft(access.endsAt);

  const used = Math.min(access.questionsUsedThisMonth, access.freeLimit);

  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <div>
        <h1 className="text-title-1 text-foreground">Billing</h1>
        <Card className="mt-6">
          <h2 className="text-title-3 text-foreground">{planName(access.plan)}</h2>
          {access.isPaid ? (
            <>
              {remaining !== null && (
                <p className="mt-4 flex items-baseline gap-3 text-foreground">
                  <span className="font-mono text-metric tabular-nums">{remaining}</span>
                  <span className="text-body text-muted">{remaining === 1 ? "day" : "days"} left</span>
                </p>
              )}
              <p className="mt-2 text-body text-muted">
                Unlimited questions
                {access.endsAt ? ` until ${formatDate(access.endsAt)}. It won't renew by itself.` : "."}
              </p>
            </>
          ) : (
            <>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-foreground">
                <span className="font-mono text-metric tabular-nums">
                  {used}/{access.freeLimit}
                </span>
                <span className="text-body text-muted">questions used this month</span>
              </p>
              <ProgressBar
                value={access.freeLimit > 0 ? (used / access.freeLimit) * 100 : 100}
                tone={access.canAnswer ? "brand" : "warning"}
                label="Free questions used this month"
                className="mt-6"
              />
              <p className="mt-4 text-body text-muted">
                {access.canAnswer
                  ? "Every study tool is included. The count resets at the start of each month."
                  : "You've used them all. Get a pass to keep going now, or wait for the reset at the start of next month."}
              </p>
            </>
          )}
        </Card>
      </div>

      <Section
        title={access.isPaid ? "Add more time" : "Get a pass"}
        description={
          access.isPaid
            ? "If your exam date moves. New days start when your current pass ends."
            : "Unlimited questions. You pay once and nothing renews."
        }
      >
        <RowList>
          {paidPlans.map((plan) => {
            const price = priceFor(plan.id, country);
            return (
              <li key={plan.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <h3 className="text-title-3 text-foreground">{plan.name}</h3>
                  <p className="mt-1 text-body text-muted">
                    <span className="font-mono tabular-nums text-foreground">${price.amountUsd}</span>
                    {price.regional && ", regional price"}
                  </p>
                </div>
                <CheckoutButton
                  plan={plan.id as Exclude<typeof plan.id, "free">}
                  variant={plan.highlight && !access.isPaid ? "primary" : "secondary"}
                  size="md"
                  messageClassName="max-w-40"
                  next="/billing"
                >
                  {access.isPaid ? `Add ${plan.days} days` : "Buy"}
                  {!access.isPaid && <span className="sr-only"> {plan.name}</span>}
                </CheckoutButton>
              </li>
            );
          })}
        </RowList>
        <TextLink href="/pricing">Compare passes</TextLink>
      </Section>

      <Section title="Receipts">
        <p className="border-t border-border pt-4 text-body text-muted">
          Paddle, our payment provider, emails you a receipt after each purchase. If you can&apos;t find it, look
          in your spam folder.
        </p>
      </Section>
    </div>
  );
}
