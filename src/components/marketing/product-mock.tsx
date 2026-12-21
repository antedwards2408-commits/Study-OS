"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Clock, Pause, Play, Sparkles, X } from "lucide-react";

/*
  A self-playing, illustrative product mock. Everything is HTML/CSS: the
  readiness gauge fill is a rotating half-disc clipped by its container, bars
  grow with scaleX, and option checks fade/scale in. Only transform and
  opacity change. It pauses off-screen, has a visible pause/play control
  (WCAG 2.2.2), and renders a static frame for prefers-reduced-motion. All
  numbers are sample data, labelled as such.
*/

const WEEKS = [
  { label: "Week 1", readiness: 0.41, bars: [0.38, 0.46, 0.33, 0.52] },
  { label: "Week 2", readiness: 0.52, bars: [0.47, 0.55, 0.44, 0.58] },
  { label: "Week 3", readiness: 0.6, bars: [0.55, 0.63, 0.52, 0.64] },
  { label: "Week 4", readiness: 0.66, bars: [0.62, 0.68, 0.6, 0.69] },
  { label: "Week 5", readiness: 0.71, bars: [0.68, 0.73, 0.66, 0.74] },
];

const CATEGORIES = [
  "Management of Care",
  "Pharmacology",
  "Safety & Infection",
  "Physiological Adaptation",
];

const OPTIONS = [
  { text: "Potassium 3.1 mEq/L", correct: true },
  { text: "Weight down 1 kg since yesterday", correct: false },
  { text: "Reports leg cramps", correct: true },
  { text: "Blood pressure 84/50 mm Hg", correct: true },
  { text: "Urine output 60 mL/hr", correct: false },
];

// Order in which the "learner" ticks options before submitting.
const PICK_ORDER = [0, 2, 3];
// Steps: 0 idle, 1-3 picks, 4 submitted (rationale), 5 readiness update.
const STEP_MS = [1400, 900, 900, 1100, 2600, 2400];
const FINAL_STEP = 5;

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

function useCountUp(target: number, animate: boolean) {
  const [value, setValue] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    fromRef.current = target;
    if (!animate || from === target) {
      const id = requestAnimationFrame(() => setValue(target));
      return () => cancelAnimationFrame(id);
    }
    let frame = 0;
    const start = performance.now();
    const duration = 1400;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(from + (target - from) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, animate]);

  return value;
}

export function ProductMock() {
  const reduced = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [week, setWeek] = useState(0);
  const [step, setStep] = useState(0);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const playing = inView && !reduced && !userPaused;

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => {
      if (step < FINAL_STEP) {
        if (step + 1 === FINAL_STEP) {
          setWeek((w) => Math.min(w + 1, WEEKS.length - 1));
        }
        setStep(step + 1);
      } else {
        setStep(0);
      }
    }, STEP_MS[step]);
    return () => window.clearTimeout(id);
  }, [playing, step]);

  // Reduced motion: show one meaningful, static frame.
  const shownWeek = reduced ? WEEKS.length - 1 : week;
  const shownStep = reduced ? 4 : step;
  const current = WEEKS[shownWeek];
  const percent = useCountUp(Math.round(current.readiness * 100), playing);
  const picked = new Set(PICK_ORDER.slice(0, Math.min(shownStep, 3)));
  const submitted = shownStep >= 4;

  return (
    <figure className="mx-auto w-full max-w-[560px]" data-paused={userPaused ? "" : undefined}>
      <div
        ref={rootRef}
        className="relative w-full [perspective:1200px]"
        aria-label="Illustration of the StudyOS coach with sample data"
        role="img"
      >
        <div className="so-enter">
          <div className="so-float rounded-[28px] border border-white/70 bg-white/80 p-2 shadow-[0_30px_80px_-30px_rgba(76,29,149,0.45)] ring-1 ring-slate-900/5 backdrop-blur">
            <div className="rounded-[22px] border border-border bg-surface p-4 sm:p-5">
              {/* Top bar */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="so-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  </span>
                  <span className="text-xs font-medium text-foreground">
                    Today&apos;s plan
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-muted">
                    <Clock className="h-3 w-3" aria-hidden />
                    20 min
                  </span>
                </div>
                <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                  Sample data
                </span>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                {/* Readiness */}
                <div className="rounded-2xl border border-violet-100 bg-[#faf8ff] p-4">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                      Readiness
                    </p>
                    <p className="text-[11px] text-muted tabular-nums">
                      {current.label}
                    </p>
                  </div>

                  <Gauge value={current.readiness} />

                  <div className="relative -mt-9 text-center">
                    <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                      {Math.round(percent)}%
                    </p>
                    <p className="text-[11px] leading-tight text-muted">
                      estimated pass probability
                    </p>
                  </div>

                  <div className="mt-4 space-y-2">
                    {CATEGORIES.map((name, i) => (
                      <div key={name}>
                        <div className="flex justify-between text-[10px] text-muted">
                          <span className="truncate">{name}</span>
                        </div>
                        <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full w-full origin-left rounded-full bg-brand-light transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
                            style={{
                              transform: `scaleX(${current.bars[i]})`,
                              opacity: 0.55 + current.bars[i] * 0.45,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Question card */}
                <div className="relative overflow-hidden rounded-2xl border border-border bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand">
                      Select all that apply
                    </span>
                    <span className="text-[10px] text-muted tabular-nums">
                      Q 7 / 15
                    </span>
                  </div>
                  <p className="mt-2.5 text-[13px] leading-snug text-foreground">
                    A client with heart failure is receiving furosemide. Which
                    findings need follow-up?
                  </p>

                  <ul className="mt-3 space-y-1.5">
                    {OPTIONS.map((option, i) => {
                      const isPicked = picked.has(i);
                      const showResult = submitted && (isPicked || option.correct);
                      return (
                        <li
                          key={option.text}
                          className={`relative flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[12px] transition-colors duration-300 ${
                            isPicked
                              ? "border-brand/40 bg-brand-soft text-foreground"
                              : "border-border text-slate-600"
                          }`}
                        >
                          <span
                            className={`relative flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isPicked ? "border-brand bg-brand" : "border-slate-300 bg-white"
                            }`}
                          >
                            <Check
                              aria-hidden
                              className={`h-3 w-3 text-white transition-[transform,opacity] duration-300 ease-out ${
                                isPicked ? "scale-100 opacity-100" : "scale-50 opacity-0"
                              }`}
                            />
                          </span>
                          <span className="min-w-0 flex-1 truncate">{option.text}</span>
                          <span
                            className={`shrink-0 transition-[transform,opacity] duration-300 ease-out ${
                              showResult ? "scale-100 opacity-100" : "scale-75 opacity-0"
                            }`}
                          >
                            {option.correct ? (
                              <Check aria-hidden className="h-3.5 w-3.5 text-success" />
                            ) : (
                              <X aria-hidden className="h-3.5 w-3.5 text-danger" />
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <div
                    className={`mt-3 rounded-lg bg-slate-900 p-2.5 text-[11px] leading-snug text-slate-100 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      submitted
                        ? "translate-y-0 opacity-100"
                        : "translate-y-3 opacity-0"
                    }`}
                  >
                    <p className="flex items-center gap-1 font-semibold text-violet-200">
                      <Sparkles aria-hidden className="h-3 w-3" />
                      Why
                    </p>
                    <p className="mt-1 text-slate-300">
                      Furosemide wastes potassium: low K⁺ and cramps signal
                      hypokalemia; low BP suggests fluid loss. Weight loss and
                      this urine output are expected effects.
                    </p>
                  </div>

                  {/* Shimmer sweep on the submit moment */}
                  <div
                    aria-hidden
                    className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${
                      shownStep === 4 && !reduced ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <div className="so-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
                  </div>
                </div>
              </div>

              {/* Plan strip */}
              <div className="mt-4 grid grid-cols-3 gap-2 text-[11px]">
                {[
                  { label: "Warm-up review", done: true },
                  { label: "Pharmacology set", done: shownStep >= 4 },
                  { label: "Case study", done: false },
                ].map((task) => (
                  <div
                    key={task.label}
                    className="flex items-center gap-1.5 rounded-lg border border-border bg-slate-50 px-2 py-1.5"
                  >
                    <span
                      className={`relative flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full ${
                        task.done ? "bg-success" : "border border-slate-300 bg-white"
                      }`}
                    >
                      <Check
                        aria-hidden
                        className={`h-2.5 w-2.5 text-white transition-[transform,opacity] duration-300 ${
                          task.done ? "scale-100 opacity-100" : "scale-50 opacity-0"
                        }`}
                      />
                    </span>
                    <span className="truncate text-slate-600">{task.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Floating chip */}
        <div
          aria-hidden
          className={`absolute -right-2 top-24 hidden rounded-xl border border-border bg-white px-3 py-2 text-[11px] shadow-lg transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:block lg:-right-8 ${
            shownStep === FINAL_STEP && !reduced
              ? "translate-y-0 opacity-100"
              : "translate-y-2 opacity-0"
          }`}
        >
          <p className="font-medium text-foreground">Readiness updated</p>
          <p className="text-muted">Weak spot queued for tomorrow</p>
        </div>
      </div>
      <figcaption className="mt-4 flex items-center justify-center gap-3 text-xs text-muted lg:justify-end">
        <span>
          Sample data for illustration only. Score changes are not typical
          results.
        </span>
        {reduced ? null : (
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            aria-pressed={userPaused}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 font-medium text-foreground shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            {userPaused ? (
              <Play className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <Pause className="h-3.5 w-3.5" aria-hidden />
            )}
            {userPaused ? "Play animation" : "Pause animation"}
          </button>
        )}
      </figcaption>
    </figure>
  );
}

/** Half-circle gauge: a rotating half-disc revealed through a clipping box. */
function Gauge({ value }: { value: number }) {
  const angle = Math.max(0, Math.min(1, value)) * 180;
  return (
    <div className="relative mx-auto mt-3 aspect-[2/1] w-full max-w-[180px] overflow-hidden">
      <div className="absolute inset-x-0 top-0 aspect-square w-full">
        {/* Track */}
        <div className="absolute inset-0 rounded-full bg-slate-200/70" />
        {/* Fill: bottom half-disc, rotated clockwise into view */}
        <div
          className="absolute inset-0 transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <div className="absolute inset-x-0 bottom-0 h-1/2 rounded-b-full bg-gradient-to-l from-violet-500 to-brand" />
        </div>
        {/* Inner mask turns the disc into a ring */}
        <div className="absolute inset-[13%] rounded-full bg-[#faf8ff]" />
      </div>
    </div>
  );
}
