import type { CSSProperties } from "react";
import { Gauge } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  READINESS_LABELS,
  clamp01,
  pct,
  probabilityTone,
} from "./format";
import type { ReadinessLabel } from "@/lib/exam/readiness";

export interface ReadinessView {
  probability: number;
  low: number;
  high: number;
  coverage: number;
  label: ReadinessLabel;
}

// Semicircle geometry (viewBox 0 0 200 112): centre (100,100), radius 80.
const CX = 100;
const CY = 100;
const R = 80;

/** A low–high band at least this wide tells the learner nothing useful. */
const MAX_USEFUL_RANGE_WIDTH = 0.4;

function pointAt(fraction: number): [number, number] {
  const theta = Math.PI * (1 - clamp01(fraction));
  return [CX + R * Math.cos(theta), CY - R * Math.sin(theta)];
}

function arc(from: number, to: number): string {
  const [x1, y1] = pointAt(from);
  const [x2, y2] = pointAt(to);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const strokeByTone = {
  danger: "stroke-danger",
  warning: "stroke-warning",
  success: "stroke-success",
};

/**
 * Pass-probability gauge. The solid arc is the point estimate; the wide pale
 * arc behind it is the low-high uncertainty band, drawn only once it is
 * narrow enough (< 40 points) to mean something. The needle sweeps in on
 * mount via @starting-style (transform only) and is static under
 * prefers-reduced-motion.
 */
export function ReadinessGauge({ readiness }: { readiness: ReadinessView }) {
  const enoughData = readiness.label !== "not_enough_data";
  const tone = probabilityTone(readiness.probability);
  const label = READINESS_LABELS[readiness.label];
  const showRange = enoughData && readiness.high - readiness.low < MAX_USEFUL_RANGE_WIDTH;
  const needleDeg = -90 + 180 * clamp01(readiness.probability);

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-muted" />
            <h2 className="text-base font-semibold text-foreground">Pass readiness</h2>
            <Badge tone="brand" className="uppercase tracking-wide text-[10px]">
              Beta
            </Badge>
          </div>
          <p className="text-sm text-muted mt-0.5">
            Estimated chance of passing the NCLEX-RN if you sat it today.
          </p>
        </div>
        <Badge tone={label.tone} className="flex-shrink-0">
          {label.text}
        </Badge>
      </div>

      <div className="flex flex-col items-center">
        <svg
          viewBox="0 0 200 112"
          className="w-full max-w-xs"
          role="img"
          aria-label={
            enoughData
              ? `Estimated pass probability ${pct(readiness.probability)}` +
                (showRange ? `, range ${pct(readiness.low)} to ${pct(readiness.high)}` : "")
              : "Not enough data to estimate pass probability yet"
          }
        >
          <path d={arc(0, 1)} className="stroke-slate-100" strokeWidth={14} fill="none" strokeLinecap="round" />
          {enoughData && (
            <>
              {showRange && (
                <path
                  d={arc(readiness.low, readiness.high)}
                  className={cn(strokeByTone[tone], "opacity-25")}
                  strokeWidth={22}
                  fill="none"
                />
              )}
              <path
                d={arc(0, readiness.probability)}
                className={strokeByTone[tone]}
                strokeWidth={14}
                fill="none"
                strokeLinecap="round"
              />
              <g
                style={
                  {
                    "--needle": `${needleDeg}deg`,
                    transformOrigin: `${CX}px ${CY}px`,
                    transformBox: "view-box",
                  } as CSSProperties
                }
                className="[transform:rotate(var(--needle))] transition-transform duration-1000 ease-out starting:[transform:rotate(-90deg)] motion-reduce:transition-none"
              >
                <line x1={CX} y1={CY} x2={CX} y2={CY - R + 18} className="stroke-foreground" strokeWidth={3} strokeLinecap="round" />
              </g>
              <circle cx={CX} cy={CY} r={6} className="fill-foreground" />
            </>
          )}
          {/* Passing-standard tick at 50% */}
          <line x1={CX} y1={CY - R - 10} x2={CX} y2={CY - R + 10} className="stroke-slate-300" strokeWidth={1.5} strokeDasharray="2 2" />
        </svg>

        <div className="-mt-1 text-center">
          <div className="text-3xl font-semibold text-foreground tabular-nums">
            {enoughData ? pct(readiness.probability) : "--"}
          </div>
          <div className="text-xs text-muted mt-0.5">
            {!enoughData
              ? "Answer more questions to unlock your estimate"
              : showRange
                ? `Likely range ${pct(readiness.low)}–${pct(readiness.high)}`
                : `${label.text} · Your range narrows as you practise`}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-xs text-muted">
          <span>Blueprint coverage</span>
          <span className="tabular-nums">{pct(readiness.coverage)}</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full w-full origin-left rounded-full bg-brand transition-transform duration-700 starting:scale-x-0 motion-reduce:transition-none"
            style={{ transform: `scaleX(${clamp01(readiness.coverage)})` }}
          />
        </div>
        <p className="text-xs text-muted">
          The more of the test plan you practise, the tighter this estimate gets.
        </p>
      </div>

      {!enoughData && (
        <LinkButton href="/exam/diagnostic" size="sm" className="self-start">
          Take the diagnostic
        </LinkButton>
      )}
    </Card>
  );
}
