import Link from "next/link";
import { SectionHeading } from "./section-heading";
import { WaitlistForm } from "./waitlist-form";

export function FinalCta() {
  return (
    <section
      id="waitlist"
      aria-labelledby="waitlist-title"
      className="border-t border-border py-16 md:py-24 lg:py-32"
    >
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-16">
        <div>
          <SectionHeading
            id="waitlist-title"
            title="Your exam date deserves a plan, not a guess."
            description="Join the waitlist to hear when StudyOS opens in your country, or start the free diagnostic today."
          />
          <p data-reveal="fade" className="mt-6 text-body text-muted">
            Ready now?{" "}
            <Link href="/sign-up" className="link-draw text-brand-text">
              Create a free account
            </Link>
          </p>
        </div>
        <div data-reveal="object" className="relative rounded-2xl border border-border bg-surface p-4 sm:p-8">
          <WaitlistForm />
        </div>
      </div>
    </section>
  );
}
