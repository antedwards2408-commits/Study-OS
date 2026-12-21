// Plans, prices and regional (purchasing-power) pricing.
// Pure and dependency-free: safe to import from client components.

export type PlanId = "free" | "pass_30" | "pass_90" | "pass_180";
export type PaidPlanId = Exclude<PlanId, "free">;

export type Plan = {
  id: PlanId;
  name: string;
  /** Length of access in days; null for the free tier (no expiry). */
  days: number | null;
  standardUsd: number;
  regionalUsd: number;
  highlight?: boolean;
  features: string[];
};

/** Answered questions per calendar month (UTC) on the free tier. */
export const FREE_MONTHLY_QUESTION_LIMIT = 50;

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    days: null,
    standardUsd: 0,
    regionalUsd: 0,
    features: [
      `${FREE_MONTHLY_QUESTION_LIMIT} practice questions per month`,
      "All NGN question types",
      "Rationales for every answer",
    ],
  },
  {
    id: "pass_30",
    name: "30-day pass",
    days: 30,
    standardUsd: 39,
    regionalUsd: 19,
    features: [
      "Unlimited practice questions",
      "Adaptive study plan",
      "Readiness score",
      "One-time payment, no subscription",
    ],
  },
  {
    id: "pass_90",
    name: "90-day pass",
    days: 90,
    standardUsd: 79,
    regionalUsd: 39,
    highlight: true,
    features: [
      "Everything in the 30-day pass",
      "Full-length exam simulations",
      "Spaced-repetition review queue",
      "One-time payment, no subscription",
    ],
  },
  {
    id: "pass_180",
    name: "180-day pass",
    days: 180,
    standardUsd: 119,
    regionalUsd: 59,
    features: [
      "Everything in the 90-day pass",
      "Best value for longer study timelines",
      "One-time payment, no subscription",
    ],
  },
];

export const PAID_PLAN_IDS: readonly PaidPlanId[] = ["pass_30", "pass_90", "pass_180"];

/** ISO 3166-1 alpha-2 codes that get regional pricing. */
export const REGIONAL_COUNTRIES: readonly string[] = [
  "PH", "IN", "NG", "KE", "NP", "PK", "BD", "GH", "ZW", "UG", "VN", "ID", "LK", "EG",
];

const REGIONAL_SET = new Set(REGIONAL_COUNTRIES);

export function isPlanId(value: unknown): value is PlanId {
  return value === "free" || isPaidPlanId(value);
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return value === "pass_30" || value === "pass_90" || value === "pass_180";
}

export function getPlan(id: PlanId): Plan {
  // PLANS covers every PlanId, so this never returns undefined.
  return PLANS.find((p) => p.id === id)!;
}

/** Upper-cases and validates a 2-letter country code; returns null for unknown/placeholder values. */
export function normalizeCountry(country: string | null | undefined): string | null {
  if (!country) return null;
  const code = country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;
  // XX = unknown (Cloudflare), T1 = Tor (fails the regex anyway).
  if (code === "XX") return null;
  return code;
}

export function isRegionalCountry(country: string | null | undefined): boolean {
  const code = normalizeCountry(country);
  return code !== null && REGIONAL_SET.has(code);
}

export function priceFor(
  plan: PlanId,
  country: string | null | undefined,
): { amountUsd: number; regional: boolean } {
  const p = getPlan(plan);
  const regional = plan !== "free" && isRegionalCountry(country);
  return { amountUsd: regional ? p.regionalUsd : p.standardUsd, regional };
}

/** Visitor country from edge geo headers (Vercel, then Cloudflare). */
export function countryFromHeaders(h: Headers): string | null {
  return normalizeCountry(h.get("x-vercel-ip-country")) ?? normalizeCountry(h.get("cf-ipcountry"));
}
