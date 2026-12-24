import { LinkButton } from "@/components/ui/button";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";

export function PricingTeaser() {
  return (
    <section aria-labelledby="pricing-title" className="border-t border-border py-16 md:py-24 lg:py-32">
      <div data-reveal="heading" className="page">
        <h2 id="pricing-title" className="text-title-1 text-balance text-foreground">
          The full question bank for ${FULL_ACCESS.usd}
        </h2>
        <p className="mt-4 max-w-2xl text-reading text-muted">
          All {CIVICS_2025.bank} official questions of the 2025 test, the {CIVICS_2008.bank} of the 2008
          test, every practice exam, mock interviews and a tutor that knows your results. You pay once and nothing renews.
        </p>
        <div className="mt-8">
          <LinkButton href="/pricing" variant="secondary" size="lg">
            See what you get
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
