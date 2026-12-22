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
