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
import { freeDaysOn, lastFreeDay } from "@/lib/billing/free-days";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { CIVICS_2008, CIVICS_2025, SENIOR_RULES } from "@/lib/exam/civics";
import { DAILY_AI_LIMIT } from "@/lib/ai/limit";
import { WORD_COUNT } from "@/lib/exam/words";
import { READING, WRITING } from "@/lib/exam/english-test";
import { examCount } from "@/lib/exam/exam-sets";
import { LANGS } from "@/lib/i18n/languages";
import { getT } from "@/lib/i18n/server";
import type { T } from "@/lib/i18n/translate";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: `${t("Full access for ${usd}", { usd: FULL_ACCESS.usd })} | PassN400`,
    description: t(
      "All {bank} official questions of the 2025 US citizenship civics test with every practice test and mock interviews. One payment, no subscription.",
      { bank: CIVICS_2025.bank },
    ),
  };
}

const EXAMS = {
  new: examCount(CIVICS_2025, "standard"),
  old: examCount(CIVICS_2008, "standard"),
  senior: examCount(CIVICS_2025, "senior"),
};

/** What `t` takes: a text and its numbers. */
type Text = Parameters<T>;

const INCLUDED: Text[] = [
  ["Mock interviews with an AI officer, short or full length"],
  ["Interviews about your own Form N-400, which stays in your browser"],
  ["Listen mode: questions and answers read out, hands-free"],
  ["A tutor that knows your weak topics and missed questions"],
  ["All {count} official questions of the 2025 test", { count: CIVICS_2025.bank }],
  ["All {count} questions of the 2008 test, if you filed earlier", { count: CIVICS_2008.bank }],
  ["{new} full practice tests, or {old} for the 2008 test", { new: EXAMS.new, old: EXAMS.old }],
  ["Results by section and topic, weakest first"],
  ["{count} N-400 and oath words with their meanings", { count: WORD_COUNT }],
  ["All {count} reading and writing sentences", { count: READING.length + WRITING.length }],
  ["Unlimited practice and mistake review"],
];

const COMPARISON: { label: string; free: Text | boolean; paid: Text | boolean }[] = [
  {
    label: "Practice tests with results by topic",
    free: ["Practice test {number}", { number: 1 }],
    paid: ["All {count}, as often as you like", { count: EXAMS.new }],
  },
  { label: "Question bank", free: false, paid: ["All {count} questions", { count: CIVICS_2025.bank }] },
  { label: "Mock interview", free: ["One, without AI"], paid: ["AI officer, new questions each time"] },
  { label: "Interview about your own form", free: false, paid: true },
  { label: "Listen mode, hands-free", free: false, paid: true },
  { label: "Interview day guide", free: true, paid: true },
  { label: "N-400 and civics tutor", free: false, paid: ["Looks in the official USCIS texts and knows your results, {count} messages a day", { count: DAILY_AI_LIMIT }] },
  {
    label: "Reading and writing practice",
    free: false,
    paid: ["{count} sentences", { count: READING.length + WRITING.length }],
  },
  { label: "N-400 words with their meanings", free: false, paid: ["{count} words", { count: WORD_COUNT }] },
  { label: "Answers for your state", free: false, paid: true },
  {
    label: "Questions, answers and explanations in your language",
    free: ["Practice test {number}", { number: 1 }],
    paid: true,
  },
  { label: "Daily study plan", free: false, paid: true },
  { label: "Readiness score", free: false, paid: true },
  { label: "Mistake review", free: false, paid: true },
];

const FAQ: FaqItem[] = [
  {
    q: "Is this a subscription?",
    a: ["No. You pay ${usd} once. Nothing renews, and your access has no end date.", { usd: FULL_ACCESS.usd }],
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
    a: "Practice test 1, at the real length, with your score, your results by topic and every official answer. You can take it as often as you like. You also get one mock interview with a recorded officer, without AI. The interview day guide is free too, even without an account. Everything else comes with full access.",
  },
  {
    q: "Is the mock interview like the real one?",
    a: "You choose. The full length has the oath, questions about you and your Form N-400, three tries each for reading and writing, and civics with the official rules, in about 20 minutes. The short one has the same four parts in about 5. You answer out loud and the officer replies. On the real interview the officer also has your file and can ask about your own case. Ours is a computer, not USCIS.",
  },
  {
    q: "Can I use PassN400 in my language?",
    a: [
      "Yes, in {count} languages: choose yours at the top. The test is in English, so you learn the questions and answers in English, and next to them you see what they mean in your language. The explanations and the tutor are in your language too. Where USCIS has its own translation we use it. The others are ours, and we say so.",
      { count: LANGS.length },
    ],
  },
  {
    q: "What is your refund policy?",
    a: "If you are not satisfied with PassN400 or with our service, you get a full refund. Write to us on the contact page. You don't have to give a reason.",
  },
];

const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

async function Cell({ value }: { value: Text | boolean }) {
  const t = await getT();
  if (value === true) {
    return <Check className="h-5 w-5 text-foreground" strokeWidth={1.5} role="img" aria-label={t("Included")} />;
  }
  if (value === false) {
    return <Minus className="h-5 w-5 text-muted" strokeWidth={1.5} role="img" aria-label={t("Not included")} />;
  }
  return <span>{t(...value)}</span>;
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
  const t = await getT();
  const user = await getSessionUser();
  const free = freeDaysOn();
  const owned = user ? await hasFullAccess(user.id) : false;

  return (
    <div className="public-page flex flex-1 flex-col">
      <SiteHeader signedIn={user !== null} />
      <PaddleCheckout />
      <main className="flex-1">
        <section className="page pt-12 pb-16 md:pt-16 md:pb-24">
          <h1 className="enter max-w-3xl text-title-1 text-balance text-foreground">
            {t("All {bank} official questions, and every practice test, for ${usd}", { bank: CIVICS_2025.bank, usd: FULL_ACCESS.usd })}
          </h1>
          <p className="enter mt-4 max-w-2xl text-reading text-muted" style={at(90)}>
            {t("Everything the officer can ask on the civics test, plus mock interviews to practice answering out loud. You pay once, and nothing renews.")}
          </p>

          <div className="mt-8 grid items-start gap-12 md:mt-12 lg:grid-cols-2 lg:gap-16">
            <div className="enter lg:sticky lg:top-24" style={at(180)}>
              <Card className="lift sm:p-8">
                <h2 className="text-title-2 text-foreground">{t(FULL_ACCESS.name)}</h2>
                {owned ? (
                  <>
                    <ClearLocks />
                    <p className="mt-2 text-body text-muted">{t("You already have it. There is nothing more to pay.")}</p>
                    <LinkButton href="/practice-tests" size="lg" className="mt-6 w-full sm:w-auto">
                      {t("Go to practice tests")}
                    </LinkButton>
                  </>
                ) : (
                  <>
                    {free && (
                      <div className="mt-6 border-b border-border pb-6">
                        <p className="text-title-3 text-foreground">
                          {t("Everything is free for everyone through {date}.", { date: lastFreeDay(t.locale) })}
                        </p>
                        <p className="mt-2 text-body text-muted">
                          {user
                            ? t("Your account has it already. You don't need to pay.")
                            : t("Create an account and start. You don't need a card.")}
                        </p>
                        <LinkButton href={user ? "/start" : "/sign-up"} size="lg" className="mt-6 w-full sm:w-auto">
                          {user ? t("Start studying") : t("Start free")}
                        </LinkButton>
                        <p className="mt-6 text-body text-foreground">
                          {t("After that, practice test 1 stays free. Pay once if you want to keep everything:")}
                        </p>
                      </div>
                    )}
                    <p className="mt-6 font-mono text-metric tabular-nums text-foreground">${FULL_ACCESS.usd}</p>
                    <p className="mt-2 text-small text-muted">
                      {t("One payment in US dollars. Taxes may apply at checkout.")}
                    </p>
                    <p className="mt-4 text-body text-foreground">
                      {t("Not satisfied? You get a full refund.")}{" "}
                      <Link href="/refunds" className="text-brand-text underline underline-offset-4">
                        {t("How refunds work")}
                      </Link>
                    </p>
                    <div className="mt-6">
                      {user ? (
                        <>
                          <CheckoutButton variant={free ? "secondary" : "primary"} className="w-full sm:w-auto">{t("Get full access")}</CheckoutButton>
                          <Link
                            href="/practice-tests"
                            className="mt-3 inline-flex min-h-11 items-center text-body text-brand-text underline underline-offset-4"
                          >
                            {t("Back to your free practice test")}
                          </Link>
                        </>
                      ) : (
                        <LinkButton href="/sign-up?next=/pricing" variant={free ? "secondary" : "primary"} size="lg" className="w-full sm:w-auto">
                          {t("Get full access")}
                        </LinkButton>
                      )}
                    </div>
                  </>
                )}
                <ul className="mt-8 grid gap-3 border-t border-border pt-6">
                  {INCLUDED.map((feature, i) => (
                    <li key={feature[0]} className="flex items-start gap-3 text-body text-foreground">
                      <Check
                        className="play-tick mt-0.5 h-5 w-5 shrink-0 text-muted"
                        style={at(600 + i * 70)}
                        strokeWidth={1.5}
                        aria-hidden
                      />
                      {t(...feature)}
                    </li>
                  ))}
                </ul>
              </Card>
              <p className="mt-4 text-body text-muted">
                {t("Paying for a class, a library or a church?")}{" "}
                <Link href="/groups" className="text-brand-text underline underline-offset-4">
                  {t("See group access")}
                </Link>
              </p>
            </div>

            <div className="enter-fade" style={at(420)}>
              <h2 className="text-title-2 text-foreground">{t("What's inside")}</h2>
              <p className="mt-1 mb-4 text-body text-muted">
                {t("The 2025 list. Every square is one official question.")}
              </p>
              <BankMap test={CIVICS_2025}>
                <section aria-label={t("Practice tests")} className="border-y border-border py-6">
                  <h3 className="text-title-3 text-foreground">{t("Practice tests")}</h3>
                  <p className="mt-2 text-body text-muted">
                    {t("{new} full tests with {asked} questions each, scored by section and topic. {senior} shorter ones with {asked2} for people 65 or older who have been permanent residents for 20 years.", {
                      new: EXAMS.new,
                      asked: CIVICS_2025.asked,
                      senior: EXAMS.senior,
                      asked2: SENIOR_RULES.asked,
                    })}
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
                {t("Free or full access")}
              </h2>
            </div>
            <table className="w-full text-body">
              <thead>
                <tr className="text-start text-small text-muted">
                  <th scope="col" className="pb-3 font-normal">
                    {t("Feature")}
                  </th>
                  <th scope="col" className="w-24 pb-3 ps-4 font-normal sm:w-36">
                    {t("Free")}
                  </th>
                  <th scope="col" className="w-28 pb-3 ps-4 font-normal sm:w-40">
                    {t("Full access")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row.label} className="border-t border-border align-top">
                    <th scope="row" className="py-4 text-start font-normal text-foreground">
                      {t(row.label)}
                    </th>
                    <td className="py-4 ps-4 text-foreground">
                      <Cell value={row.free} />
                    </td>
                    <td className="py-4 ps-4 text-foreground">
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
                {t("Payment questions")}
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
