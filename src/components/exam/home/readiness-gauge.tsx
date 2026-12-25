import type { CSSProperties, ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { READINESS_LABELS, clamp01, pct } from "./format";
import type { ReadinessLabel } from "@/lib/exam/readiness";
import { getT } from "@/lib/i18n/server";

export interface ReadinessView {
  probability: number;
  low: number;
  high: number;
  coverage: number;
  label: ReadinessLabel;
}

/** A low-high band at least this wide needs a plain-language caveat. */
export const WIDE_RANGE = 0.4;

/** 0-100% scale: the tinted band is the likely range, the mark is the estimate. */
export function RangeScale({
  readiness,
  playOnScroll,
}: {
  readiness: Pick<ReadinessView, "probability" | "low" | "high">;
  playOnScroll?: boolean;
}) {
  const low = clamp01(readiness.low) * 100;
  const high = clamp01(readiness.high) * 100;
  const span = Math.max(high - low, 1);
  // The band opens on the whole scale (0-100%) and narrows to the likely range.
  // This origin is the point that keeps both of its ends on the scale's ends.
  const narrowing = {
    "--from": 100 / span,
    transformOrigin: span < 100 ? `${(low / (100 - span)) * 100}% 50%` : undefined,
  } as CSSProperties;
  return (
    // The scale runs from left to right in every language.
    <div aria-hidden dir="ltr" data-play={playOnScroll ? "" : undefined} className="mt-4">
      <div className="relative h-2 rounded-full bg-fill-strong">
        <div
          className="gauge-band absolute inset-y-0 min-w-1 rounded-full bg-brand/35"
          style={{ left: `${low}%`, width: `${high - low}%`, ...narrowing }}
        />
        <div
          className="gauge-mark absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-brand"
          style={{ left: `${clamp01(readiness.probability) * 100}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between font-mono text-caption tabular-nums text-muted">
        <span>0%</span>
        <span>100%</span>
      </div>
    </div>
  );
}

/**
 * Pass estimate as one large number that always travels with its range
 * (DESIGN.md section 7). `children` sits below, e.g. the trend.
 */
export async function ReadinessGauge({
  readiness,
  children,
  playOnScroll = false,
}: {
  readiness: ReadinessView;
  children?: ReactNode;
  /** The range narrows when it is scrolled to. Needs a RevealObserver on the page. */
  playOnScroll?: boolean;
}) {
  const t = await getT();
  const enoughData = readiness.label !== "not_enough_data";
  const label = READINESS_LABELS[readiness.label];
  const wide = readiness.high - readiness.low >= WIDE_RANGE;

  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-title-3 text-foreground">{t("Pass readiness")}</h2>
        <Badge tone={label.tone} className="shrink-0">
          {t(label.text)}
        </Badge>
      </div>

      {enoughData ? (
        <>
          <p className="mt-4 font-mono text-metric tabular-nums text-foreground">
            {pct(readiness.probability)}
          </p>
          <p className="mt-2 text-body text-foreground">
            {t("Likely range")}{" "}
            <span className="font-mono text-small tabular-nums">
              {t("{value} to {value2}", { value: pct(readiness.low), value2: pct(readiness.high) })}
            </span>
          </p>
          <RangeScale readiness={readiness} playOnScroll={playOnScroll} />
          <p className="mt-2 text-small text-muted">
            {t("Estimated chance of passing the civics test if you took it today.")}
            {wide && t(" This range is still wide. It narrows as you answer more questions.")}
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 text-body text-muted">
            {t("Answer more questions and we'll estimate your chance of passing, with an honest range.")}
          </p>
          <LinkButton href="/exam/diagnostic" variant="secondary" size="sm" className="mt-4">
            {t("Take the diagnostic")}
          </LinkButton>
        </>
      )}

      <div className="mt-6 border-t border-border pt-4">
        <div className="mb-2 flex items-baseline justify-between text-small">
          <span className="text-muted">{t("Official questions tried")}</span>
          <span className="font-mono tabular-nums text-foreground">{pct(readiness.coverage)}</span>
        </div>
        <ProgressBar value={clamp01(readiness.coverage) * 100} label={t("Official questions tried")} />
      </div>

      {children}
    </Card>
  );
}
