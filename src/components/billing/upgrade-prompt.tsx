import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { FULL_ACCESS } from "@/lib/billing/pricing";

/**
 * Inline card shown when a free learner has used their monthly question
 * allowance. Drop it in place of the next question.
 */
export function UpgradePrompt({
  questionsUsed,
  freeLimit,
  className,
  next = "/pricing",
}: {
  questionsUsed: number;
  freeLimit: number;
  className?: string;
  /** Where to return after sign-up if the checkout call reports signed out. */
  next?: string;
}) {
  const pct = freeLimit > 0 ? (questionsUsed / freeLimit) * 100 : 100;

  return (
    <Card className={className}>
      <h2 className="text-title-2 text-foreground">
        You&apos;ve used all {freeLimit} free questions this month
      </h2>
      <p className="mt-2 max-w-prose text-body text-muted">
        Get every question and every practice exam for ${FULL_ACCESS.usd}. You pay once and nothing
        renews. Your progress is saved, and your free questions reset at the start of next month.
      </p>

      <div className="mt-6">
        <div className="mb-2 flex justify-between text-small text-muted">
          <span>Free questions this month</span>
          <span className="font-mono tabular-nums">
            {Math.min(questionsUsed, freeLimit)} / {freeLimit}
          </span>
        </div>
        <ProgressBar value={pct} tone="warning" label="Free questions used this month" />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-start">
        <CheckoutButton size="md" className="w-full sm:w-auto" next={next}>
          Get full access for ${FULL_ACCESS.usd}
        </CheckoutButton>
        <LinkButton href="/pricing" variant="secondary">
          See what you get
        </LinkButton>
      </div>
    </Card>
  );
}
