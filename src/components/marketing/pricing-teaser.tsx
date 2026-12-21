import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

const INCLUDED = [
  "Free diagnostic to start",
  "Passes for 30, 90 or 180 days",
  "Prices set by region",
  "Pick the length that matches your exam date",
];

export function PricingTeaser() {
  return (
    <section aria-labelledby="pricing-title" className="py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div
          data-reveal
          className="relative overflow-hidden rounded-3xl border border-border bg-surface p-8 shadow-sm md:p-12"
        >
          <div
            aria-hidden
            className="so-drift-b pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-200/50 blur-3xl"
          />
          <div className="relative grid gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-brand">
                Pricing
              </p>
              <h2
                id="pricing-title"
                className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
              >
                Start free. Passes from{" "}
                <span className="text-brand">$19</span>.
              </h2>
              <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted">
                Choose a pass for the time you need, priced for where you
                live rather than for a US salary.
              </p>
              <Link
                href="/pricing"
                className="group mt-7 inline-flex items-center gap-2 rounded-xl bg-foreground px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-800"
              >
                See pricing for your country
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </div>
            <ul className="space-y-3">
              {INCLUDED.map((item) => (
                <li key={item} className="flex items-start gap-3 text-foreground">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100">
                    <Check className="h-3.5 w-3.5 text-success" aria-hidden />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
