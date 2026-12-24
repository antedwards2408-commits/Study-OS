import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Check } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { RevealObserver } from "@/components/marketing/reveal-observer";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { FeaturedPlan, PlanRow } from "@/components/billing/plan-card";
import { PaddleCheckout } from "@/components/billing/paddle-checkout";
import { getSessionUser } from "@/lib/supabase/session-user";
import {
  FREE_MONTHLY_QUESTION_LIMIT as FREE_LIMIT,
  PLANS,
  countryFromHeaders,
  isRegionalCountry,
  priceFor,
} from "@/lib/billing/pricing";

export const metadata: Metadata = {
  title: "Pricing - NCLEX-RN passes | StudyOS",
  description:
    "One-time NCLEX-RN prep passes for 30, 90 or 180 days. One-time payment, no subscription, no auto-renew.",
};

/**
 * Free and paid unlock the same screens; the only difference is the monthly cap
 * on answered questions. A simulation needs 85+ answers, so the cap blocks it.
 */
const COMPARISON: { label: string; free: string | boolean; paid: string | boolean }[] = [
  { label: "Answered questions", free: `${FREE_LIMIT} per month`, paid: "Unlimited" },
  { label: "All question types (SATA, bowtie, matrix, case studies)", free: true, paid: true },
  { label: "Rationales for NCLEX-style questions", free: true, paid: true },
  { label: "Personalized daily study plan", free: true, paid: true },
  { label: "Full-length exam simulations (85 questions or more)", free: "Too long for the free limit", paid: true },
  { label: "Readiness score", free: true, paid: true },
  { label: "Mistake review (spaced repetition)", free: true, paid: true },
];

const FAQ: FaqItem[] = [
  {
    q: "Is this a subscription?",
    a: "No. Every pass is a single one-time payment. It never auto-renews and we never charge your card again unless you choose to buy another pass.",
  },
  {
    q: "Which pass should I choose?",
    a: "Many candidates study for 6 to 12 weeks, which is why we suggest the 90-day pass. If your exam is already booked within a month, the 30-day pass is enough; if you're just starting your review, the 180-day pass gives you the most room.",
  },
  {
    q: "What happens when my pass ends?",
    a: "You drop back to the free plan. Your progress, history and readiness data are kept, so if you buy another pass later you pick up right where you left off.",
  },
  {
    q: "Can I extend before my pass runs out?",
    a: "Yes. You can buy another pass at any time from your billing page to extend your access.",
  },
  {
    q: "Why is my price lower than the standard price?",
    a: "We offer regional pricing so nurses everywhere can afford quality prep. The price is based on the country you are browsing from.",
  },
  {
    q: "What is your refund policy?",
    a: "Refunds are handled under our refund policy.",
  },
  {
    q: "What's the difference between free and a pass?",
    a: `The question limit. Free accounts can answer ${FREE_LIMIT} questions per month; every pass includes unlimited questions. The daily plan, readiness score and mistake review are included either way. A full simulation needs at least 85 questions, so you need a pass to finish one.`,
  },
];

const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

function Cell({ value }: { value: string | boolean }) {
  if (value === true) {
    return <Check className="h-5 w-5 text-foreground" strokeWidth={1.5} role="img" aria-label="Included" />;
  }
  return <span>{value}</span>;
}

export default async function PricingPage() {
  const country = countryFromHeaders(await headers());
  const regional = country ? isRegionalCountry(country) : false;

  const user = await getSessionUser();
  const signedIn = Boolean(user);

  const priced = PLANS.map((plan) => ({ plan, ...priceFor(plan.id, country) }));
  const featured = priced.find(({ plan }) => plan.highlight);
  const others = priced.filter((p) => p !== featured);

  return (
    <div className="public-page flex flex-1 flex-col">
      <SiteHeader />
      <PaddleCheckout />
      <main className="flex-1">
        <section className="page pt-12 pb-16 md:pt-16 md:pb-24">
          <h1 className="enter text-title-1 text-balance text-foreground">
            One payment. Study until exam day.
          </h1>
          <p className="enter mt-4 max-w-2xl text-reading text-muted" style={at(90)}>
            A pass removes the free plan&apos;s limit of {FREE_LIMIT} questions a month. You pay once,
            and it never renews by itself.
          </p>

          <div className="mt-8 grid items-start gap-8 md:mt-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
            {featured && (
              <div className="enter" style={at(180)}>
                <FeaturedPlan {...featured} signedIn={signedIn} />
              </div>
            )}
            <ul className="enter-fade border-b border-border" style={at(420)}>
              {others.map((p) => (
                <PlanRow key={p.plan.id} {...p} signedIn={signedIn} />
              ))}
            </ul>
          </div>

          <p className="mt-6 max-w-prose text-small text-muted">
            Prices are in US dollars. Taxes may apply at checkout.
            {regional &&
              " You are seeing the regional price for the country you are browsing from."}
          </p>
        </section>

        <section
          aria-labelledby="compare-title"
          className="border-t border-border bg-surface py-16 md:py-24"
        >
          <div className="page grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
            <div data-reveal="heading">
              <h2 id="compare-title" className="text-title-1 text-foreground">
                Free or a pass
              </h2>
            </div>
            <table className="w-full text-body">
              <thead>
                <tr className="text-left text-small text-muted">
                  <th scope="col" className="pb-3 font-normal">
                    Feature
                  </th>
                  <th scope="col" className="w-24 pb-3 pl-4 font-normal sm:w-36">
                    Free
                  </th>
                  <th scope="col" className="w-24 pb-3 pl-4 font-normal sm:w-36">
                    Any pass
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.label} className="border-t border-border align-top">
                    <th scope="row" className="py-4 text-left font-normal text-foreground">
                      {row.label}
                    </th>
                    <td className="py-4 pl-4 text-foreground">
                      <Cell value={row.free} />
                    </td>
                    <td className="py-4 pl-4 text-foreground">
                      <Cell value={row.paid} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section
          aria-labelledby="pricing-faq-title"
          className="border-t border-border py-16 md:py-24"
        >
          <div className="page grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
            <div data-reveal="heading" className="self-start lg:sticky lg:top-24">
              <h2 id="pricing-faq-title" className="text-title-1 text-foreground">
                Payment questions
              </h2>
            </div>
            <FaqList items={FAQ} />
          </div>
        </section>
      </main>
      <SiteFooter />
      <RevealObserver />
    </div>
  );
}
