import Link from "next/link";
import { LinkButton } from "@/components/ui/button";
import { ProductView } from "./product-view";

export function Hero() {
  return (
    <section className="page pt-16 pb-16 md:pt-24 md:pb-24 lg:pb-32">
      <h1 className="text-display text-balance text-foreground">Know when you&apos;re ready.</h1>
      <p className="mt-6 max-w-2xl text-reading text-muted">
        NCLEX-RN prep for internationally educated nurses. StudyOS finds your gaps, builds a short
        plan for each day, and tells you honestly how close you are to passing.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
        <LinkButton href="/sign-up" size="lg">
          Start free diagnostic
        </LinkButton>
        <Link
          href="#waitlist"
          className="press inline-flex min-h-11 items-center text-body text-brand-text underline-offset-4 hover:underline"
        >
          Join the waitlist
        </Link>
      </div>
      <div className="mt-16 md:mt-24">
        <ProductView />
      </div>
    </section>
  );
}
