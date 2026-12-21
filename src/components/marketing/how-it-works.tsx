import type { CSSProperties } from "react";
import { CalendarCheck, Gauge, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionHeading } from "./section-heading";

interface Step {
  icon: LucideIcon;
  title: string;
  body: string;
  detail: string[];
}

const STEPS: Step[] = [
  {
    icon: Stethoscope,
    title: "Take a short diagnostic",
    body: "An adaptive set of questions across all eight client-need categories finds where you stand, without a three-hour mock exam.",
    detail: ["Adapts to your answers", "Covers every test-plan category"],
  },
  {
    icon: CalendarCheck,
    title: "Follow your daily plan",
    body: "Each day you get a focused session built from your weak spots, plus quick reviews of past mistakes before you forget them.",
    detail: ["Sized to the minutes you have", "Mistakes come back at the right time"],
  },
  {
    icon: Gauge,
    title: "Watch your readiness",
    body: "Your readiness score estimates your chance of passing today, and shows which categories are holding it back.",
    detail: ["Updates after every session", "Explains what moved it"],
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="scroll-mt-20 border-y border-border bg-surface py-20 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <SectionHeading
          id="how-it-works-title"
          eyebrow="How it works"
          title="Diagnostic, daily plan, readiness. Repeat until ready."
          description="No giant question bank to wade through. The coach decides what is worth your time today."
        />

        <ol className="relative mt-14 grid gap-6 md:grid-cols-3">
          {/* Connector line (desktop) */}
          <div
            aria-hidden
            className="absolute left-[16%] right-[16%] top-7 hidden h-px bg-gradient-to-r from-violet-200 via-brand/40 to-violet-200 md:block"
          />
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            return (
              <li
                key={step.title}
                data-reveal
                style={{ "--reveal-delay": `${i * 120}ms` } as CSSProperties}
                className="relative rounded-2xl border border-border bg-background p-6"
              >
                <div className="relative flex items-center gap-3">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-lg shadow-violet-700/20">
                    <Icon className="h-6 w-6" aria-hidden />
                  </div>
                  <span className="text-sm font-medium text-muted">Step {i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-foreground">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
                <ul className="mt-4 space-y-1.5 border-t border-border pt-4">
                  {step.detail.map((d) => (
                    <li key={d} className="flex items-center gap-2 text-sm text-slate-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-light" aria-hidden />
                      {d}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
