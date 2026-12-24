// What StudyOS costs: one payment for everything, or the free plan with a monthly limit.
// Pure and dependency-free: safe to import from client components.

/** Values of the database's plan_tier. The timed passes are no longer sold. */
export type PlanId = "free" | "pass_30" | "pass_90" | "pass_180";

export const FULL_ACCESS = {
  name: "Full access",
  /** What the site shows. Paddle charges the price behind PADDLE_PRICE_FULL_ACCESS: keep them equal. */
  usd: 10,
  /** Stored as the longest pass the database knows, without an end date. */
  plan: "pass_180",
} as const satisfies { name: string; usd: number; plan: PlanId };

/** Answered questions per calendar month (UTC) on the free plan. The database checks it too: migration 0009. */
export const FREE_MONTHLY_QUESTION_LIMIT = 10;

/** Questions in the diagnostic inside the app: a free month covers the short one. */
export const diagnosticLength = (paid: boolean): number => (paid ? 20 : FREE_MONTHLY_QUESTION_LIMIT);
