import type { CSSProperties } from "react";
import Link from "next/link";
import { WaitlistForm } from "./waitlist-form";

export function FinalCta() {
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-title"
      className="relative scroll-mt-20 overflow-hidden py-20 md:py-28"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="so-drift-a absolute left-1/2 top-10 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-violet-200/50 blur-3xl" />
      </div>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 md:px-8 lg:grid-cols-2 lg:items-center">
        <div data-reveal className="text-center lg:text-left">
          <p className="text-sm font-semibold uppercase tracking-wider text-brand">
            Get early access
          </p>
          <h2
            id="waitlist-title"
            className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
          >
            Your exam date deserves a plan, not a guess.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-lg leading-relaxed text-muted lg:mx-0">
            Join the waitlist to hear when StudyOS opens in your country, or
            start the free diagnostic today.
          </p>
          <p className="mt-6 text-sm text-muted">
            Prefer to start now?{" "}
            <Link href="/sign-up" className="font-medium text-brand hover:underline">
              Create a free account
            </Link>
          </p>
        </div>
        <div
          data-reveal
          style={{ "--reveal-delay": "120ms" } as CSSProperties}
          className="relative rounded-3xl border border-border bg-surface p-6 shadow-[0_24px_60px_-30px_rgba(76,29,149,0.35)] sm:p-8"
        >
          <WaitlistForm />
        </div>
      </div>
    </section>
  );
}
