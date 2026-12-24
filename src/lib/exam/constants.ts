// Fixed ids seeded by supabase/migrations/0003_exam_prep.sql.

export const NCLEX_RN_SLUG = "nclex-rn";
export const NCLEX_RN_EXAM_ID = "a0000000-0000-4000-8000-000000000001";

/** NCLEX-RN client-need categories, in test-plan order. ids/slugs match the migration seed. */
export const NCLEX_RN_CATEGORIES = [
  { id: "c0000000-0000-4000-8000-000000000001", slug: "management-of-care", name: "Management of Care", weight: 0.18 },
  { id: "c0000000-0000-4000-8000-000000000002", slug: "safety-infection-control", name: "Safety and Infection Prevention and Control", weight: 0.13 },
  { id: "c0000000-0000-4000-8000-000000000003", slug: "health-promotion-maintenance", name: "Health Promotion and Maintenance", weight: 0.09 },
  { id: "c0000000-0000-4000-8000-000000000004", slug: "psychosocial-integrity", name: "Psychosocial Integrity", weight: 0.09 },
  { id: "c0000000-0000-4000-8000-000000000005", slug: "basic-care-comfort", name: "Basic Care and Comfort", weight: 0.09 },
  { id: "c0000000-0000-4000-8000-000000000006", slug: "pharmacological-parenteral", name: "Pharmacological and Parenteral Therapies", weight: 0.16 },
  { id: "c0000000-0000-4000-8000-000000000007", slug: "reduction-of-risk-potential", name: "Reduction of Risk Potential", weight: 0.12 },
  { id: "c0000000-0000-4000-8000-000000000008", slug: "physiological-adaptation", name: "Physiological Adaptation", weight: 0.14 },
] as const;

export type NclexCategorySlug = (typeof NCLEX_RN_CATEGORIES)[number]["slug"];

/**
 * CareQA questions (supabase/seed/careqa) come from Spain's nursing exams, not the NCLEX, and no nurse
 * has checked them. They appear in Question bank practice only and never move ability or readiness.
 * Their licence requires a visible credit.
 */
export const isCareQaQuestion = (id: string) => id.startsWith("d1000000-");
/** The same rule as an id range, for database filters. */
export const CAREQA_FIRST = "d1000000-0000-0000-0000-000000000000";
export const CAREQA_LAST = "d1000000-ffff-ffff-ffff-ffffffffffff";

/** Plans that grant full (paid) access. "free" is the implicit default when no entitlement is active. */
export const PAID_PLANS = ["pass_30", "pass_90", "pass_180"] as const;

/** Length in days of each paid plan, for billing code that creates entitlements. */
export const PLAN_DURATION_DAYS = { pass_30: 30, pass_90: 90, pass_180: 180 } as const;
