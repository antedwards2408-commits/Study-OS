/** Plans that grant full (paid) access. "free" is the implicit default when no entitlement is active. */
export const PAID_PLANS = ["pass_30", "pass_90", "pass_180"] as const;

/** Length in days of each paid plan, for billing code that creates entitlements. */
export const PLAN_DURATION_DAYS = { pass_30: 30, pass_90: 90, pass_180: 180 } as const;

/** Questions in the diagnostic inside the app. */
export const DIAGNOSTIC_LENGTH = 20;
