import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Section, TextLink } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress-bar";
import { daysLeft, planName } from "@/components/billing/plan-label";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getAccess } from "@/lib/billing/access";
import { FULL_ACCESS } from "@/lib/billing/pricing";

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

  const access = await getAccess(supabase, user.id);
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
                Every question and every practice exam
                {access.endsAt ? `, until ${formatDate(access.endsAt)}` : ", with no end date"}. You won&apos;t be
                charged again.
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
                  : "You've used them all. Get full access to keep going now, or wait for the reset at the start of next month."}
              </p>
            </>
          )}
        </Card>
      </div>

      {!(access.isPaid && access.endsAt === null) && (
        <Section title="Full access" description="Every question and every practice exam, for the 2025 and the 2008 test.">
          <div className="border-t border-border pt-6">
            <CheckoutButton size="md" next="/billing">
              Get full access for ${FULL_ACCESS.usd}
            </CheckoutButton>
            <p className="mt-3 text-body text-muted">
              One payment, no subscription.
            </p>
            <TextLink href="/pricing">See what you get</TextLink>
          </div>
        </Section>
      )}

      <Section title="Receipts">
        <p className="border-t border-border pt-4 text-body text-muted">
          Paddle, our payment provider, emails you a receipt after each purchase. If you can&apos;t find it, look
          in your spam folder.
        </p>
      </Section>
    </div>
  );
}
