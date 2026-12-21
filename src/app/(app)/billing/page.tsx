import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CalendarClock, Receipt } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { AccessBadge, daysLeft, planName } from "@/components/billing/access-badge";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { UpgradePrompt } from "@/components/billing/upgrade-prompt";
import { createClient } from "@/lib/supabase/server";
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
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/sign-in");

  const [access, h] = await Promise.all([getAccess(supabase, auth.user.id), headers()]);
  const country = countryFromHeaders(h);
  const paidPlans = PLANS.filter((p) => p.id !== "free");
  const remaining = daysLeft(access.endsAt);

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-semibold text-foreground">Billing</h1>
        <p className="text-sm text-muted mt-1">
          Your NCLEX-RN pass, usage and purchase history.
        </p>
      </div>

      <Card>
        <CardHeader
          title="Current plan"
          description={
            access.isPaid
              ? "Full access to the question bank, simulations and readiness score."
              : "Free plan - limited monthly practice questions."
          }
          action={
            <AccessBadge plan={access.plan} isPaid={access.isPaid} endsAt={access.endsAt} />
          }
        />

        {access.isPaid ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
              <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden />
              <div className="text-sm">
                <p className="font-medium text-foreground">{planName(access.plan)}</p>
                {access.endsAt ? (
                  <p className="text-muted">
                    Access until {formatDate(access.endsAt)}
                    {remaining !== null &&
                      ` (${remaining} day${remaining === 1 ? "" : "s"} left)`}
                    . Your pass won&apos;t renew automatically.
                  </p>
                ) : (
                  <p className="text-muted">Active pass.</p>
                )}
              </div>
            </div>
            <p className="text-sm text-muted">Unlimited practice questions while your pass is active.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-foreground">Questions used this month</span>
                <span className="text-muted">
                  {access.questionsUsedThisMonth} / {access.freeLimit}
                </span>
              </div>
              <ProgressBar
                value={
                  access.freeLimit > 0
                    ? (access.questionsUsedThisMonth / access.freeLimit) * 100
                    : 100
                }
                tone={access.canAnswer ? "brand" : "warning"}
              />
              <p className="mt-2 text-xs text-muted">
                The free allowance resets at the start of each month.
              </p>
            </div>
            {!access.canAnswer && (
              <UpgradePrompt
                questionsUsed={access.questionsUsedThisMonth}
                freeLimit={access.freeLimit}
                next="/billing"
              />
            )}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title={access.isPaid ? "Extend your access" : "Upgrade to a pass"}
          description={
            access.isPaid
              ? "Exam date moved? Add more time with another one-time pass."
              : "One-time payment. No subscription, no auto-renew."
          }
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {paidPlans.map((plan) => {
            const price = priceFor(plan.id, country);
            return (
              <div
                key={plan.id}
                className={`flex flex-col gap-3 rounded-xl border p-4 ${
                  plan.highlight ? "border-brand" : "border-border"
                }`}
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{plan.name}</p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                    ${price.amountUsd}
                  </p>
                  {price.regional && (
                    <p className="text-xs text-muted">Regional price applied</p>
                  )}
                </div>
                <CheckoutButton
                  plan={plan.id as Exclude<typeof plan.id, "free">}
                  variant={plan.highlight ? "primary" : "secondary"}
                  size="sm"
                  className="w-full"
                  next="/billing"
                >
                  {access.isPaid ? `Add ${plan.days} days` : "Choose"}
                </CheckoutButton>
              </div>
            );
          })}
        </div>
        <div className="mt-4">
          <LinkButton href="/pricing" variant="ghost" size="sm">
            Compare plans and policies
          </LinkButton>
        </div>
      </Card>

      <Card>
        <CardHeader title="Receipts" description="Proof of purchase for your records or employer" />
        <div className="flex items-start gap-3 text-sm text-muted">
          <Receipt className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden />
          <p>
            A receipt is emailed to you by our payment provider after every
            purchase. Can&apos;t find it? Check your spam folder or contact
            support and we&apos;ll resend it. Refunds are available within 7
            days of purchase if you&apos;ve answered fewer than 100 questions.
          </p>
        </div>
      </Card>
    </div>
  );
}
