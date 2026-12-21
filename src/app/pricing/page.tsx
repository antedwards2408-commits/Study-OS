import type { Metadata } from "next";
import { headers } from "next/headers";
import { Check, Globe, Minus, RotateCcw, ShieldCheck, Wallet } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { PlanCard } from "@/components/billing/plan-card";
import { createClient } from "@/lib/supabase/server";
import { PLANS, countryFromHeaders, isRegionalCountry, priceFor } from "@/lib/billing/pricing";

export const metadata: Metadata = {
  title: "Pricing - NCLEX-RN passes | StudyOS",
  description:
    "One-time NCLEX-RN prep passes for 30, 90 or 180 days. No subscription, no auto-renew, with a pass promise and a 7-day refund.",
};

const COMPARISON: { label: string; free: string | boolean; paid: string | boolean }[] = [
  { label: "Practice questions", free: "50 per month", paid: "Unlimited, full bank" },
  { label: "All NGN item types (SATA, bowtie, matrix, case studies)", free: true, paid: true },
  { label: "Detailed rationales", free: true, paid: true },
  { label: "Adaptive daily practice", free: false, paid: true },
  { label: "Full-length CAT simulations", free: false, paid: true },
  { label: "Readiness score & pass prediction", free: false, paid: true },
  { label: "Spaced-repetition review of missed concepts", free: false, paid: true },
  { label: "Pass promise", free: false, paid: true },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "Is this a subscription?",
    a: "No. Every pass is a single one-time payment. It never auto-renews and we never charge your card again unless you choose to buy another pass.",
  },
  {
    q: "Which pass should I choose?",
    a: "Most candidates study for 6 to 12 weeks, which is why the 90-day pass is our most popular. If your exam is already booked within a month, the 30-day pass is enough; if you're just starting nursing school review, the 180-day pass gives you the most room.",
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
    a: "We offer regional pricing so nurses everywhere can afford quality prep. Your price is based on the country you're browsing from and is applied automatically at checkout.",
  },
  {
    q: "How does the pass promise work?",
    a: "If you complete at least 80% of the question bank, reach a \"likely to pass\" readiness score, and still don't pass the NCLEX-RN, we'll extend your access for 90 days free. Just contact support with your results.",
  },
  {
    q: "What is your refund policy?",
    a: "If you change your mind within 7 days of purchase and have answered fewer than 100 questions, we'll refund you in full - no questions asked.",
  },
];

const POLICIES = [
  {
    icon: ShieldCheck,
    title: "Pass promise",
    body: "Complete 80% of the question bank and reach a \"likely\" readiness score. If you still don't pass, we extend your access for 90 days, free.",
  },
  {
    icon: RotateCcw,
    title: "7-day refund",
    body: "Full refund within 7 days of purchase if you've answered fewer than 100 questions.",
  },
  {
    icon: Wallet,
    title: "One-time payment",
    body: "Pay once for a fixed period of access. No subscription and no auto-renew - ever.",
  },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) {
    return <Check className="mx-auto h-4 w-4 text-success" aria-label="Included" />;
  }
  if (value === false) {
    return <Minus className="mx-auto h-4 w-4 text-slate-300" aria-label="Not included" />;
  }
  return <span>{value}</span>;
}

export default async function PricingPage() {
  const country = countryFromHeaders(await headers());
  const regional = country ? isRegionalCountry(country) : false;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const signedIn = Boolean(auth.user);

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-16 text-center md:px-8 md:pt-24">
          <p className="text-sm font-medium text-brand">NCLEX-RN prep pricing</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            One payment. Study until exam day.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
            Pick a pass that matches your exam date. No subscription, no
            auto-renew - and if you put in the work and still don&apos;t pass,
            we&apos;ve got you covered.
          </p>

          {regional && (
            <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-sm text-brand">
              <Globe className="h-4 w-4" aria-hidden />
              Regional pricing applied for your country - prices below are
              already discounted.
            </div>
          )}
        </section>

        {/* Plans */}
        <section className="mx-auto max-w-6xl px-4 py-12 md:px-8">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((plan) => {
              const price = priceFor(plan.id, country);
              return (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  amountUsd={price.amountUsd}
                  regional={price.regional}
                  signedIn={signedIn}
                />
              );
            })}
          </div>
          <p className="mt-6 text-center text-xs text-muted">
            Prices in USD. Taxes may apply at checkout depending on your location.
          </p>
        </section>

        {/* Policies */}
        <section className="mx-auto max-w-6xl px-4 py-8 md:px-8">
          <div className="grid gap-4 md:grid-cols-3">
            {POLICIES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="h-5 w-5" aria-hidden />
                </div>
                <h3 className="mt-3 text-base font-semibold text-foreground">{title}</h3>
                <p className="mt-1 text-sm text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Free vs paid */}
        <section className="mx-auto max-w-4xl px-4 py-16 md:px-8">
          <h2 className="text-center text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Free vs. pass
          </h2>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-border bg-surface shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th scope="col" className="px-5 py-3 font-medium text-muted">Feature</th>
                  <th scope="col" className="px-5 py-3 text-center font-medium text-muted">Free</th>
                  <th scope="col" className="px-5 py-3 text-center font-medium text-brand">Any pass</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.label} className="border-b border-border last:border-0">
                    <th scope="row" className="px-5 py-3 text-left font-normal text-foreground">
                      {row.label}
                    </th>
                    <td className="px-5 py-3 text-center text-muted">
                      <Cell value={row.free} />
                    </td>
                    <td className="px-5 py-3 text-center text-foreground">
                      <Cell value={row.paid} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-4 pb-24 md:px-8">
          <h2 className="text-center text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Frequently asked questions
          </h2>
          <div className="mt-8 flex flex-col gap-3">
            {FAQ.map(({ q, a }) => (
              <details
                key={q}
                className="group rounded-2xl border border-border bg-surface px-5 py-4 shadow-sm"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-foreground">
                  {q}
                  <span className="text-muted transition-transform group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-sm text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
