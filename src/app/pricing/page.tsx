import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { RevealObserver } from "@/components/marketing/reveal-observer";
import { BankMap } from "@/components/marketing/bank-map";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { ClearLocks } from "@/components/billing/clear-locks";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { PaddleCheckout } from "@/components/billing/paddle-checkout";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { getPaidWindow } from "@/lib/billing/access";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_2008, CIVICS_2025, SENIOR_RULES } from "@/lib/exam/civics";
import { DAILY_AI_LIMIT } from "@/lib/ai/limit";
import { READING, WRITING } from "@/lib/exam/english-test";
import { examCount } from "@/lib/exam/exam-sets";

export const metadata: Metadata = {
  title: `Full access for $${FULL_ACCESS.usd} | StudyOS`,
  description: `All ${CIVICS_2025.bank} official questions of the 2025 US citizenship civics test with every practice test and mock interviews. One payment, no subscription.`,
};

const EXAMS = {
  new: examCount(CIVICS_2025, "standard"),
  old: examCount(CIVICS_2008, "standard"),
  senior: examCount(CIVICS_2025, "senior"),
};

const INCLUDED = [
  "Mock interviews with an AI officer, short or full length",
  "A tutor that knows your weak topics and missed questions",
  `All ${CIVICS_2025.bank} official questions of the 2025 test`,
  `All ${CIVICS_2008.bank} questions of the 2008 test, if you filed earlier`,
  `${EXAMS.new} full practice tests, or ${EXAMS.old} for the 2008 test`,
  "Results by section and topic, weakest first",
  `All ${READING.length + WRITING.length} reading and writing sentences`,
  "Unlimited practice and mistake review",
];

const COMPARISON: { label: string; free: string | boolean; paid: string | boolean }[] = [
  { label: "Practice tests with results by topic", free: "Practice test 1", paid: `All ${EXAMS.new}, as often as you like` },
  { label: "Question bank", free: false, paid: `All ${CIVICS_2025.bank} questions` },
  { label: "Mock interview with an AI officer", free: false, paid: true },
  { label: "Civics tutor", free: false, paid: `Knows your results, ${DAILY_AI_LIMIT} messages a day` },
  { label: "Reading and writing practice", free: false, paid: `${READING.length + WRITING.length} sentences` },
  { label: "Answers for your state", free: false, paid: true },
  { label: "Official Spanish text", free: false, paid: true },
  { label: "Daily study plan", free: false, paid: true },
  { label: "Readiness score", free: false, paid: true },
  { label: "Mistake review", free: false, paid: true },
];

const FAQ: FaqItem[] = [
  {
    q: "Is this a subscription?",
    a: `No. You pay $${FULL_ACCESS.usd} once. Nothing renews, and your access has no end date.`,
  },
  {
    q: "Which test do I get, 2025 or 2008?",
    a: "Both. You tell us when you filed Form N-400 and practice the right one. You can switch at any time.",
  },
  {
    q: "Aren't the official questions free?",
    a: "Yes, USCIS publishes them for free at uscis.gov. You pay for the practice around them: checked answers, mock interviews, practice tests, a tutor that knows your results, a daily plan and a review of your mistakes.",
  },
  {
    q: "What do I get without paying?",
    a: `Practice test 1, at the real length, with your score, your results by topic and every official answer. You can take it as often as you like. The other practice tests and all other tools come with full access.`,
  },
  {
    q: "Is the mock interview like the real one?",
    a: "You choose. The full length has the oath, questions about you and your Form N-400, three tries each for reading and writing, and civics with the official rules, in about 20 minutes. The short one has the same four parts in about 5. You answer out loud and the officer replies. On the real interview the officer also has your file and can ask about your own case. Ours is a computer, not USCIS.",
  },
  {
    q: "Is everything in Spanish too?",
    a: `USCIS has official Spanish text for all ${CIVICS_2008.bank} questions of the 2008 test. For the 2025 test it has none, so we show it only where a question is the same on both lists, about a third of them. The tutor can explain every question in Spanish.`,
  },
  {
    q: "What is your refund policy?",
    a: "Refunds are handled under our refund policy.",
  },
];

const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

function Cell({ value }: { value: string | boolean }) {
  if (value === true) {
    return <Check className="h-5 w-5 text-foreground" strokeWidth={1.5} role="img" aria-label="Included" />;
  }
  if (value === false) {
    return <Minus className="h-5 w-5 text-muted" strokeWidth={1.5} role="img" aria-label="Not included" />;
  }
  return <span>{value}</span>;
}

/** Whether the visitor already has access that never ends. A failed lookup must not hide the offer. */
async function hasFullAccess(userId: string): Promise<boolean> {
  try {
    const window = await getPaidWindow(await createClient(), userId);
    return window.isPaid && window.endsAt === null;
  } catch (err) {
    console.error("[pricing]", err instanceof Error ? err.message : err);
    return false;
  }
}

export default async function PricingPage() {
  const user = await getSessionUser();
  const owned = user ? await hasFullAccess(user.id) : false;

  return (
    <div className="public-page flex flex-1 flex-col">
      <SiteHeader signedIn={user !== null} />
      <PaddleCheckout />
      <main className="flex-1">
        <section className="page pt-12 pb-16 md:pt-16 md:pb-24">
          <h1 className="enter max-w-3xl text-title-1 text-balance text-foreground">
            All {CIVICS_2025.bank} official questions, and every practice test, for ${FULL_ACCESS.usd}
          </h1>
          <p className="enter mt-4 max-w-2xl text-reading text-muted" style={at(90)}>
            Everything the officer can ask on the civics test, plus mock interviews to practice answering out loud. You pay once, and nothing renews.
          </p>

          <div className="mt-8 grid items-start gap-12 md:mt-12 lg:grid-cols-2 lg:gap-16">
            <div className="enter lg:sticky lg:top-24" style={at(180)}>
              <Card className="lift sm:p-8">
                <h2 className="text-title-2 text-foreground">{FULL_ACCESS.name}</h2>
                {owned ? (
                  <>
                    <ClearLocks />
                    <p className="mt-2 text-body text-muted">You already have it. There is nothing more to pay.</p>
                    <LinkButton href="/practice-tests" size="lg" className="mt-6 w-full sm:w-auto">
                      Go to practice tests
                    </LinkButton>
                  </>
                ) : (
                  <>
                    <p className="mt-6 font-mono text-metric tabular-nums text-foreground">${FULL_ACCESS.usd}</p>
                    <p className="mt-2 text-small text-muted">
                      One payment in US dollars. Taxes may apply at checkout.
                    </p>
                    <div className="mt-6">
                      {user ? (
                        <>
                          <CheckoutButton className="w-full sm:w-auto">Get full access</CheckoutButton>
                          <Link
                            href="/practice-tests"
                            className="mt-3 inline-flex min-h-11 items-center text-body text-brand-text underline underline-offset-4"
                          >
                            Back to your free practice test
                          </Link>
                        </>
                      ) : (
                        <LinkButton href="/sign-up?next=/pricing" size="lg" className="w-full sm:w-auto">
                          Get full access
                        </LinkButton>
                      )}
                    </div>
                  </>
                )}
                <ul className="mt-8 grid gap-3 border-t border-border pt-6">
                  {INCLUDED.map((feature, i) => (
                    <li key={feature} className="flex items-start gap-3 text-body text-foreground">
                      <Check
                        className="play-tick mt-0.5 h-5 w-5 shrink-0 text-muted"
                        style={at(600 + i * 70)}
                        strokeWidth={1.5}
                        aria-hidden
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
              </Card>
            </div>

            <div className="enter-fade" style={at(420)}>
              <h2 className="text-title-2 text-foreground">What&apos;s inside</h2>
              <p className="mt-1 mb-4 text-body text-muted">
                The 2025 list. Every square is one official question.
              </p>
              <BankMap test={CIVICS_2025}>
                <section aria-label="Practice tests" className="border-y border-border py-6">
                  <h3 className="text-title-3 text-foreground">Practice tests</h3>
                  <p className="mt-2 text-body text-muted">
                    {EXAMS.new} full tests with {CIVICS_2025.asked} questions each, scored by section and topic. {EXAMS.senior}{" "}
                    shorter ones with {SENIOR_RULES.asked} for people 65 or older who have been permanent residents for
                    20 years.
                  </p>
                </section>
              </BankMap>
            </div>
          </div>
        </section>

        <section aria-labelledby="compare-title" className="border-t border-border bg-surface py-16 md:py-24">
          <div className="page grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
            <div data-reveal="heading">
              <h2 id="compare-title" className="text-title-1 text-foreground">
                Free or full access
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
                  <th scope="col" className="w-28 pb-3 pl-4 font-normal sm:w-40">
                    Full access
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

        <section aria-labelledby="pricing-faq-title" className="border-t border-border py-16 md:py-24">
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
