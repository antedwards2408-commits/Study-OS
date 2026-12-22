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

/** Every paid pass includes all of these; passes differ only in length and price. */
const PAID_FEATURES = [
  "Unlimited practice questions",
  "All NGN question types with rationales",
  "Adaptive study plan",
  "Readiness score",
  "Full-length exam simulations",
  "Spaced-repetition review queue",
  "One-time payment, no subscription",
];

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    days: null,
    standardUsd: 0,
    regionalUsd: 0,
    features: ["Every question type and study tool", `${FREE_MONTHLY_QUESTION_LIMIT} answered questions per month`],
  },
  {
    id: "pass_30",
    name: "30-day pass",
    days: 30,
    standardUsd: 39,
    regionalUsd: 19,
    features: ["30 days of full access", ...PAID_FEATURES],
  },
  {
    id: "pass_90",
    name: "90-day pass",
    days: 90,
    standardUsd: 79,
    regionalUsd: 39,
    highlight: true,
    features: ["90 days of full access", ...PAID_FEATURES],
  },
  {
    id: "pass_180",
    name: "180-day pass",
    days: 180,
    standardUsd: 119,
    regionalUsd: 59,
    features: ["180 days of full access", ...PAID_FEATURES],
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

/**
 * Visitor country from edge geo headers. `x-vercel-ip-country` is always trusted (Vercel
 * overwrites it). `cf-ipcountry` is only trusted when TRUST_CF_IPCOUNTRY === "true", i.e. the
 * app is behind Cloudflare; otherwise a client could send it to get regional pricing.
 */
export function countryFromHeaders(h: Headers): string | null {
  const vercel = normalizeCountry(h.get("x-vercel-ip-country"));
  if (vercel) return vercel;
  if (process.env.TRUST_CF_IPCOUNTRY === "true") return normalizeCountry(h.get("cf-ipcountry"));
  return null;
}
