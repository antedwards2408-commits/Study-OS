import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { cn } from "@/lib/utils";
import type { PLANS } from "@/lib/billing/pricing";

type Plan = (typeof PLANS)[number];

function formatUsd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

/**
 * A single pricing card. Server-renderable; the paid CTA is the client
 * CheckoutButton when signed in, otherwise a link to sign up.
 */
export function PlanCard({
  plan,
  amountUsd,
  regional,
  signedIn,
  current = false,
}: {
  plan: Plan;
  amountUsd: number;
  regional: boolean;
  signedIn: boolean;
  /** True when this is the user's active plan. */
  current?: boolean;
}) {
  const isFree = plan.id === "free";
  const highlight = Boolean(plan.highlight);
  const perDay =
    !isFree && plan.days ? amountUsd / plan.days : null;

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-2xl border bg-surface p-6 shadow-sm",
        highlight ? "border-brand ring-2 ring-brand/20" : "border-border",
      )}
    >
      {highlight && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge tone="brand" className="bg-brand text-white">
            Most popular
          </Badge>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">{plan.name}</h3>
        {current && <Badge tone="success">Current plan</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted">
        {isFree
          ? "Try the platform, no card needed"
          : `${plan.days} days of full access`}
      </p>

      <div className="mt-5 flex items-baseline gap-2">
        <span className="text-4xl font-semibold tracking-tight text-foreground">
          {isFree ? "$0" : formatUsd(amountUsd)}
        </span>
        {!isFree && regional && plan.standardUsd > amountUsd && (
          <span className="text-base text-muted line-through">
            {formatUsd(plan.standardUsd)}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted">
        {isFree
          ? "Forever"
          : `One-time payment${perDay ? ` · about ${formatUsd(Math.round(perDay * 100) / 100)}/day` : ""} · no auto-renew`}
      </p>

      <ul className="mt-6 flex flex-1 flex-col gap-2.5">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-2 text-sm text-foreground">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {isFree ? (
          <LinkButton
            href={signedIn ? "/dashboard" : "/sign-up"}
            variant="secondary"
            size="lg"
            className="w-full"
          >
            {signedIn ? "Go to dashboard" : "Start free"}
          </LinkButton>
        ) : signedIn ? (
          <CheckoutButton
            plan={plan.id as Exclude<Plan["id"], "free">}
            variant={highlight ? "primary" : "secondary"}
            className="w-full"
          >
            {current ? `Extend with ${plan.name}` : `Get ${plan.name}`}
          </CheckoutButton>
        ) : (
          <LinkButton
            href="/sign-up?next=/pricing"
            variant={highlight ? "primary" : "secondary"}
            size="lg"
            className="w-full"
          >
            Get {plan.name}
          </LinkButton>
        )}
      </div>
    </div>
  );
}
