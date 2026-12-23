import { LinkButton } from "@/components/ui/button";

export function PricingTeaser() {
  return (
    <section aria-labelledby="pricing-title" className="border-t border-border py-16 md:py-24 lg:py-32">
      <div data-reveal="heading" className="page">
        <h2 id="pricing-title" className="text-title-1 text-balance text-foreground">
          Start free. Passes from $19.
        </h2>
        <p className="mt-4 max-w-2xl text-reading text-muted">
          Choose 30, 90 or 180 days to match your exam date. You pay once, at a price set for your
          region. Nothing renews.
        </p>
        <div className="mt-8">
          <LinkButton href="/pricing" variant="secondary" size="lg">
            See pricing for your country
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
