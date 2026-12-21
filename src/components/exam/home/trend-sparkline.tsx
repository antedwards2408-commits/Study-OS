import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { pct, clamp01 } from "./format";

export interface ReadinessPoint {
  probability: number;
  low: number;
  high: number;
  createdAt: string;
}

const W = 300;
const H = 96;
const PAD_X = 4;
const PAD_Y = 8;

/** Readiness over time: line = point estimate, shaded band = low-high range. */
export function TrendSparkline({ points }: { points: ReadinessPoint[] }) {
  // Oldest -> newest.
  const series = [...points].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  if (series.length < 2) {
    return (
      <Card>
        <CardHeader title="Readiness trend" description="How your pass estimate changes over time." />
        <p className="text-sm text-muted">
          Your trend appears after a couple of sessions. Each finished session adds a point.
        </p>
      </Card>
    );
  }

  const n = series.length;
  const x = (i: number) => PAD_X + (i / (n - 1)) * (W - PAD_X * 2);
  const y = (v: number) => PAD_Y + (1 - clamp01(v)) * (H - PAD_Y * 2);

  const line = series.map((p, i) => `${x(i).toFixed(1)},${y(p.probability).toFixed(1)}`).join(" ");
  const band = [
    ...series.map((p, i) => `${x(i).toFixed(1)},${y(p.high).toFixed(1)}`),
    ...series
      .map((p, i) => `${x(i).toFixed(1)},${y(p.low).toFixed(1)}`)
      .reverse(),
  ].join(" ");

  const first = series[0];
  const last = series[n - 1];
  const delta = last.probability - first.probability;
  const TrendIcon = Math.abs(delta) < 0.01 ? Minus : delta > 0 ? TrendingUp : TrendingDown;
  const trendClass = Math.abs(delta) < 0.01 ? "text-muted" : delta > 0 ? "text-success" : "text-danger";
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

  return (
    <Card>
      <CardHeader
        title="Readiness trend"
        description={`Last ${n} estimates`}
        action={
          <span className={`inline-flex items-center gap-1 text-sm font-medium ${trendClass}`}>
            <TrendIcon className="h-4 w-4" />
            {delta >= 0 ? "+" : "−"}
            {Math.round(Math.abs(delta) * 100)} pts
          </span>
        }
      />
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-24 transition-opacity duration-700 starting:opacity-0 motion-reduce:transition-none"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Readiness went from ${pct(first.probability)} to ${pct(last.probability)} over ${n} estimates`}
      >
        <line
          x1={0}
          x2={W}
          y1={y(0.5)}
          y2={y(0.5)}
          className="stroke-slate-300"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />
        <polygon points={band} className="fill-brand opacity-10" />
        <polyline
          points={line}
          fill="none"
          className="stroke-brand"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-2 flex items-center justify-between text-xs text-muted">
        <span>{fmt(first.createdAt)}</span>
        <span className="font-medium text-foreground">Now {pct(last.probability)}</span>
        <span>{fmt(last.createdAt)}</span>
      </div>
    </Card>
  );
}
