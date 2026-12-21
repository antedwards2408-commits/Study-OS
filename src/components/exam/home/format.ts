// Small presentation helpers shared by the exam home components.

export type ReadinessLabel = "not_enough_data" | "unlikely" | "borderline" | "likely" | "very_likely";
export type Tone = "neutral" | "brand" | "success" | "warning" | "danger";

export const READINESS_LABELS: Record<ReadinessLabel, { text: string; tone: Tone }> = {
  not_enough_data: { text: "Not enough data", tone: "neutral" },
  unlikely: { text: "Unlikely to pass", tone: "danger" },
  borderline: { text: "Borderline", tone: "warning" },
  likely: { text: "Likely to pass", tone: "success" },
  very_likely: { text: "Very likely to pass", tone: "success" },
};

/** 0..1 fraction -> "64%" */
export function pct(fraction: number): string {
  return `${Math.round(clamp01(fraction) * 100)}%`;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/** Colour tone for a 0..1 probability. */
export function probabilityTone(probability: number): "danger" | "warning" | "success" {
  if (probability < 0.4) return "danger";
  if (probability < 0.65) return "warning";
  return "success";
}

/**
 * Logistic transform of (ability - passingAbility) on the logit scale: the
 * chance a learner at this ability answers a passing-standard item correctly.
 * Used only to draw per-category bars on a familiar 0..100 scale.
 */
export function abilityToPercent(ability: number, passingAbility: number): number {
  return 100 / (1 + Math.exp(-(ability - passingAbility)));
}

/** Whole days from `today` (local midnight) until an ISO "YYYY-MM-DD" date. */
export function daysUntil(isoDate: string, today: Date): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d);
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - start) / 86_400_000);
}

export function formatExamDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
