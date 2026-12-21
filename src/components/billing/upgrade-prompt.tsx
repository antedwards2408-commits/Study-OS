import { Lock } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { cn } from "@/lib/utils";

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
    <div
      className={cn(
        "rounded-2xl border border-brand/30 bg-brand-soft/60 p-6 shadow-sm",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
          <Lock className="h-5 w-5" aria-hidden />
        </div>
        <div className="flex-1">
          <h3 className="text-base font-semibold text-foreground">
            You&apos;ve used all {freeLimit} free questions this month
          </h3>
          <p className="mt-1 text-sm text-muted">
            Unlock the full NCLEX-RN question bank, adaptive practice,
            simulations and your readiness score with a one-time pass. No
            subscription, no auto-renew.
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex justify-between text-xs text-muted">
          <span>Free questions this month</span>
          <span>
            {Math.min(questionsUsed, freeLimit)} / {freeLimit}
          </span>
        </div>
        <ProgressBar value={pct} tone="warning" />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start">
        <CheckoutButton plan="pass_90" size="md" next={next}>
          Get the 90-day pass
        </CheckoutButton>
        <LinkButton href="/pricing" variant="secondary">
          Compare passes
        </LinkButton>
      </div>
      <p className="mt-3 text-xs text-muted">
        Your free allowance resets at the start of next month.
      </p>
    </div>
  );
}
