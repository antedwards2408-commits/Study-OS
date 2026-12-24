import { FULL_ACCESS, type PlanId } from "@/lib/billing/pricing";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole days remaining until `endsAt` (rounded up), or null if no end date. */
export function daysLeft(endsAt: string | null, now: number = Date.now()): number | null {
  if (!endsAt) return null;
  const end = new Date(endsAt).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - now) / MS_PER_DAY));
}

export const planName = (plan: PlanId): string => (plan === "free" ? "Free" : FULL_ACCESS.name);
