import { FULL_ACCESS } from "@/lib/billing/pricing";
import { FaqList, type FaqItem } from "./faq-list";
import { SectionHeading } from "./section-heading";
import { getT } from "@/lib/i18n/server";

const FAQS: FaqItem[] = [
  {
    q: "Which test does PassN400 prepare me for?",
    a: "The civics test, which is part of the interview to become a US citizen. You can choose the 2025 test, for Form N-400 filed on or after October 20, 2025, or the 2008 test for earlier applications. The interview also checks your English speaking, reading and writing. PassN400 has practice for those too, and a mock interview that puts everything together.",
  },
  {
    q: "Where do the questions come from?",
    a: "From the lists U.S. Citizenship and Immigration Services (USCIS) publishes: 128 questions for the 2025 test and 100 for the 2008 test. We use the official wording and the official answers.",
  },
  {
    q: "Can I get the questions for free?",
    a: [
      "Yes. USCIS publishes them for free at uscis.gov. PassN400 adds the practice around them: a daily plan, practice tests, results by topic and a review of your mistakes. Practice test 1 and one mock interview are free with an account, and ${usd} once opens everything else.",
      { usd: FULL_ACCESS.usd },
    ],
  },
  {
    q: "How are my answers checked?",
    a: "You type or say your answer, and we compare it with the official answers. Small spelling mistakes and different word order are fine. If you said the same thing in other words and we missed it, you can count it as correct.",
  },
  {
    q: "What about questions with answers that change?",
    a: "Some answers depend on who is in office or where you live, such as your senators. Pick your state and we show your governor, senators and capital, looked up every day from official lists. Always check them again shortly before your interview.",
  },
  {
    q: "What does the readiness score mean?",
    a: "It is our estimate of your chance of passing the civics test if you took it today, based on your latest answers. It is an estimate, not a guarantee, and we always show its range.",
  },
  {
    q: "I'm over 65. Is there a shorter list?",
    a: "If you are 65 or older and have been a permanent resident for at least 20 years, you only need to study 20 marked questions. The question bank and practice tests have them as a separate list.",
  },
  {
    q: "Is PassN400 affiliated with USCIS?",
    a: "No. PassN400 is an independent study tool. It is not affiliated with or endorsed by USCIS or any government agency, and it does not give legal advice.",
  },
  {
    q: "What if I don't like it?",
    a: "If you are not satisfied with PassN400 or with our service, you get a full refund. Write to us on the contact page. You don't have to give a reason.",
  },
  {
    q: "What happens when I join the waitlist?",
    a: "You don't need it to start: accounts are open now. If you'd rather wait, leave your email and we'll write when there is important news. No spam.",
  },
];

export async function Faq() {
  const t = await getT();
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="py-18 md:py-24 lg:py-32"
    >
      <div className="mx-auto grid max-w-[1400px] gap-9 px-4 md:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-12 lg:gap-16">
        {/* Stays beside the questions while a long answer is open. */}
        <div className="self-start lg:sticky lg:top-24">
          <SectionHeading id="faq-title" title={t("Questions, answered honestly")} />
        </div>
        <FaqList items={FAQS} />
      </div>
    </section>
  );
}
