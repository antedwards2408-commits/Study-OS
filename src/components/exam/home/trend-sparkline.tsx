import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { pct, clamp01 } from "./format";
import { getT } from "@/lib/i18n/server";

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

/**
 * Readiness over time: line = point estimate, shaded band = low-high range,
 * dashed line = 50%. Renders nothing until there are two estimates.
 */
export async function TrendSparkline({
  points,
  playOnScroll = false,
}: {
  points: ReadinessPoint[];
  /** Draw it when scrolled to. The page must render `RevealObserver`. */
  playOnScroll?: boolean;
}) {
  const t = await getT();
  // Oldest -> newest.
  const series = [...points].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  if (series.length < 2) return null;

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
    new Date(iso).toLocaleDateString(t.locale, { month: "short", day: "numeric" });

  return (
    <div data-play={playOnScroll ? "" : undefined} className="mt-6 border-t border-border pt-4">
      <div className="mb-2 flex items-baseline justify-between gap-4 text-small">
        <h3 className="text-muted">{t("Trend, last {n} estimates", { n })}</h3>
        <span className={`inline-flex items-center gap-1 font-mono tabular-nums ${trendClass}`}>
          <TrendIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
          {/* The invisible mark keeps the sign with its number in Arabic. */}
          {t("{value} pts", { value: `\u200e${delta >= 0 ? "+" : "−"}${Math.round(Math.abs(delta) * 100)}` })}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="play-wipe h-16 w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label={t("Readiness went from {value} to {value2} over {n} estimates", { value: pct(first.probability), value2: pct(last.probability), n })}
      >
        <line
          x1={0}
          x2={W}
          y1={y(0.5)}
          y2={y(0.5)}
          className="stroke-border-control"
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
      {/* Under the ends of the line, which runs left to right in every language. */}
      <div dir="ltr" className="mt-2 flex justify-between text-caption text-muted">
        <span>{fmt(first.createdAt)}</span>
        <span>{fmt(last.createdAt)}</span>
      </div>
    </div>
  );
}
