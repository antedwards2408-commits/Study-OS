import { Badge } from "@/components/ui/badge";
import { PLANS, type PlanId } from "@/lib/billing/pricing";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole days remaining until `endsAt` (rounded up), or null if no end date. */
export function daysLeft(endsAt: string | null, now: number = Date.now()): number | null {
  if (!endsAt) return null;
  const end = new Date(endsAt).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - now) / MS_PER_DAY));
}

export function planName(plan: PlanId): string {
  return PLANS.find((p) => p.id === plan)?.name ?? (plan === "free" ? "Free" : plan);
}

/** Compact pill showing the current plan and, for passes, days left. */
export function AccessBadge({
  plan,
  isPaid,
  endsAt,
  className,
}: {
  plan: PlanId;
  isPaid: boolean;
  endsAt: string | null;
  className?: string;
}) {
  if (!isPaid) {
    return (
      <Badge tone="neutral" className={className}>
        Free plan
      </Badge>
    );
  }

  const days = daysLeft(endsAt);
  const tone = days !== null && days <= 7 ? "warning" : "brand";
  const suffix =
    days === null ? "" : days === 0 ? " · ends today" : ` · ${days} day${days === 1 ? "" : "s"} left`;

  return (
    <Badge tone={tone} className={className}>
      {planName(plan)}
      {suffix}
    </Badge>
  );
}
