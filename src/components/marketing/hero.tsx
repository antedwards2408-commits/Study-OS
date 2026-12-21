import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { ProductMock } from "./product-mock";

const POINTS = [
  "Daily plan that fits around your shifts",
  "Honest readiness score, not guesswork",
  "Every Next Gen item type",
];

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Ambient background: two blurred blobs drifting on the compositor */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="so-drift-a absolute -top-48 left-[8%] h-[520px] w-[520px] rounded-full bg-violet-300/35 blur-3xl will-change-transform" />
        <div className="so-drift-b absolute -top-24 right-[-10%] h-[460px] w-[560px] rounded-full bg-sky-200/45 blur-3xl will-change-transform" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgb(15_23_42/0.07)_1px,transparent_0)] [background-size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
      </div>

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 md:px-8 md:pt-20 md:pb-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10">
        <div className="text-center lg:text-left">
          <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 text-xs font-medium text-brand shadow-sm lg:mx-0">
            NCLEX-RN prep for internationally educated nurses
          </p>

          <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem]">
            Know when you&apos;re ready.{" "}
            <span className="bg-gradient-to-r from-brand to-violet-500 bg-clip-text text-transparent">
              Then pass with confidence.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted lg:mx-0">
            StudyOS is an AI coach that finds your gaps, builds a short plan for
            each day, and tells you honestly how close you are to passing the
            NCLEX-RN, with US-practice explanations for every answer.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link
              href="/sign-up"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-base font-medium text-white shadow-lg shadow-violet-700/20 transition-colors hover:bg-brand-light sm:w-auto"
            >
              Start free diagnostic
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
            <Link
              href="#waitlist"
              className="inline-flex w-full items-center justify-center rounded-xl border border-border bg-surface px-6 py-3 text-base font-medium text-foreground transition-colors hover:bg-slate-50 sm:w-auto"
            >
              Join the waitlist
            </Link>
          </div>

          <ul className="mx-auto mt-7 flex max-w-md flex-col gap-2 text-sm text-muted sm:max-w-none sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-5 lg:justify-start">
            {POINTS.map((point) => (
              <li key={point} className="flex items-center justify-center gap-1.5 lg:justify-start">
                <Check className="h-4 w-4 text-success" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <ProductMock />
      </div>
    </section>
  );
}
