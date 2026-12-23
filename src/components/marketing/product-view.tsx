import type { CSSProperties } from "react";
import { PlanCard, type PlanBlockView } from "@/components/exam/home/plan-card";
import { ReadinessGauge, type ReadinessView } from "@/components/exam/home/readiness-gauge";
import { TrendSparkline, type ReadinessPoint } from "@/components/exam/home/trend-sparkline";

const BLOCKS: PlanBlockView[] = [
  {
    kind: "weak_area",
    minutes: 11,
    questionCount: 7,
    label: "Focus: Pharmacological and Parenteral Therapies",
  },
  { kind: "weak_area", minutes: 10, questionCount: 7, label: "Focus: Management of Care" },
  { kind: "weak_area", minutes: 9, questionCount: 6, label: "Focus: Physiological Adaptation" },
  { kind: "review", minutes: 15, questionCount: 10, label: "Review 10 due questions" },
  { kind: "mixed", minutes: 15, questionCount: 10, label: "Mixed practice" },
];

const READINESS: ReadinessView = {
  probability: 0.62,
  low: 0.45,
  high: 0.77,
  coverage: 0.86,
  label: "borderline",
};

const TREND: ReadinessPoint[] = [
  { probability: 0.41, low: 0.2, high: 0.66, createdAt: "2027-01-04T12:00:00Z" },
  { probability: 0.46, low: 0.26, high: 0.69, createdAt: "2027-01-11T12:00:00Z" },
  { probability: 0.52, low: 0.33, high: 0.72, createdAt: "2027-01-18T12:00:00Z" },
  { probability: 0.57, low: 0.39, high: 0.75, createdAt: "2027-01-25T12:00:00Z" },
  { probability: 0.62, low: 0.45, high: 0.77, createdAt: "2027-02-01T12:00:00Z" },
];

const at = (ms: number, rise: number) =>
  ({ "--at": `${ms}ms`, "--rise": `${rise}px` }) as CSSProperties;

/** The range starts to narrow as the word "ready" lands in the headline. */
const GAUGE_START = { "--gauge-at": "700ms" } as CSSProperties;

/**
 * A still of the real exam home: the same components learners use, fed sample
 * data. `inert` keeps its buttons out of reach of clicks, focus and screen readers.
 */
export function ProductView() {
  return (
    <figure className="lift-group">
      <div
        inert
        className="enter-settle relative grid items-start gap-4 overflow-clip rounded-2xl bg-fill p-2 select-none sm:p-4 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-6 lg:p-6"
      >
        <div
          aria-hidden
          className="hero-light absolute inset-y-0 left-0 hidden w-3/4 bg-radial from-white/70 to-transparent to-70% md:block"
        />
        {/* The two cards land one after the other, the estimate last. */}
        <div className="enter lift hidden md:block" style={at(220, 24)}>
          <PlanCard blocks={BLOCKS} totalMinutes={60} hasOpenSession />
        </div>
        <div className="enter lift" style={{ ...at(340, 48), ...GAUGE_START }}>
          <ReadinessGauge readiness={READINESS}>
            <TrendSparkline points={TREND} playOnScroll />
          </ReadinessGauge>
        </div>
      </div>
      <figcaption className="mt-4 text-small text-muted">
        Your exam home: an estimate of your chance of passing, always shown with its range. Sample
        data.
      </figcaption>
    </figure>
  );
}
