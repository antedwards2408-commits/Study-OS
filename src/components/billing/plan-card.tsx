import type { CSSProperties } from "react";
import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { CheckoutButton } from "@/components/billing/checkout-button";
import type { PaidPlanId, Plan } from "@/lib/billing/pricing";

export interface PricedPlan {
  plan: Plan;
  amountUsd: number;
  regional: boolean;
}

function formatUsd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

/** The full price, struck through, when a regional price applies. */
function StandardPrice({ plan, amountUsd, regional }: PricedPlan) {
  if (!regional || plan.standardUsd <= amountUsd) return null;
  return (
    <span className="font-mono text-body font-normal tracking-normal text-muted">
      <span className="sr-only">Standard price </span>
      <s>{formatUsd(plan.standardUsd)}</s>
    </span>
  );
}

function PlanAction({
  plan,
  signedIn,
  featured,
}: {
  plan: Plan;
  signedIn: boolean;
  featured: boolean;
}) {
  const variant = featured ? "primary" : "secondary";
  const size = featured ? "lg" : "sm";
  const className = featured ? "w-full sm:w-auto" : undefined;

  if (plan.id === "free") {
    return (
      <LinkButton href={signedIn ? "/exam" : "/sign-up"} variant={variant} size={size}>
        {signedIn ? "Go to exam prep" : "Start free"}
      </LinkButton>
    );
  }
  if (!signedIn) {
    return (
      <LinkButton href="/sign-up?next=/pricing" variant={variant} size={size} className={className}>
        Get {plan.name}
      </LinkButton>
    );
  }
  return (
    <CheckoutButton
      plan={plan.id as PaidPlanId}
      variant={variant}
      size={size}
      className={className}
      messageClassName={featured ? undefined : "max-w-40"}
    >
      Get {plan.name}
    </CheckoutButton>
  );
}

/** The suggested pass: the page's focal point and its one filled button. */
export function FeaturedPlan({ signedIn, ...priced }: PricedPlan & { signedIn: boolean }) {
  const { plan, amountUsd } = priced;
  return (
    <Card className="lift sm:p-8">
      <h2 className="text-title-2 text-foreground">{plan.name}</h2>
      <p className="mt-1 text-body text-muted">Our suggestion if you have a few months to prepare.</p>
      <p className="mt-6 flex items-baseline gap-3 font-mono text-metric tabular-nums text-foreground">
        {formatUsd(amountUsd)}
        <StandardPrice {...priced} />
      </p>
      <p className="mt-2 text-small text-muted">
        One payment
        {plan.days ? `, about ${formatUsd(Math.round((amountUsd / plan.days) * 100) / 100)} a day` : ""}
      </p>
      <div className="mt-6">
        <PlanAction plan={plan} signedIn={signedIn} featured />
      </div>
      <ul className="mt-8 grid gap-x-8 gap-y-3 border-t border-border pt-6 sm:grid-cols-2">
        {plan.features.map((feature, i) => (
          <li key={feature} className="flex items-start gap-3 text-body text-foreground">
            <Check
              className="play-tick mt-0.5 h-5 w-5 shrink-0 text-muted"
              style={{ "--at": `${600 + i * 70}ms` } as CSSProperties}
              strokeWidth={1.5}
              aria-hidden
            />
            {feature}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Any other plan, as one row of a divided list. */
export function PlanRow({ signedIn, ...priced }: PricedPlan & { signedIn: boolean }) {
  const { plan, amountUsd } = priced;
  return (
    <li className="flex items-center justify-between gap-4 border-t border-border py-6">
      <div className="min-w-0">
        <h2 className="text-title-3 text-foreground">{plan.name}</h2>
        <p className="mt-1 flex items-baseline gap-2 font-mono text-title-2 tabular-nums text-foreground">
          {formatUsd(amountUsd)}
          <StandardPrice {...priced} />
        </p>
        {plan.id === "free" && (
          <p className="mt-1 text-small text-muted">{plan.features.join(", ")}</p>
        )}
      </div>
      <div className="shrink-0">
        <PlanAction plan={plan} signedIn={signedIn} featured={false} />
      </div>
    </li>
  );
}
