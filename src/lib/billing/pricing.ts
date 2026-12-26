// What PassN400 costs: one payment for everything. Without it, practice test 1 and one mock interview are free.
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

/** Group access: the same price for each place, paid at once. */
export const GROUP = {
  minPlaces: 5,
  /** What one Paddle checkout allows. Bigger groups write to us. */
  maxPlaces: 100,
  maxName: 80,
} as const;
