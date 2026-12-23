import { FaqList, type FaqItem } from "./faq-list";
import { SectionHeading } from "./section-heading";

const FAQS: FaqItem[] = [
  {
    q: "Who is StudyOS for?",
    a: "Nurses educated outside the US who are preparing for the NCLEX-RN, including nurses from the Philippines, India, Nigeria, Kenya, Nepal and many other countries. If you are a US nursing student you can use it too, but the explanations are written with internationally educated nurses in mind.",
  },
  {
    q: "What does the readiness score mean?",
    a: "It is our estimate of your probability of passing if you sat the exam today, based on how you perform across the test-plan categories and question difficulty. It is an estimate, not a guarantee. We show what is pulling it down so you know what to work on.",
  },
  {
    q: "Which question types are included?",
    a: "Multiple choice, select all that apply, matrix/grid, bowtie, drag and drop (ordered response and cloze), highlight, and unfolding case studies, covering all eight client-need categories.",
  },
  {
    q: "How long are the daily sessions?",
    a: "You choose. You set how many minutes a day you have, and the plan splits them into blocks that fit around shifts. For practice, you can stop and resume at any time.",
  },
  {
    q: "How does regional pricing work?",
    a: "Prices for each pass depend on your country, starting from $19. The pricing page shows the price for where you are.",
  },
  {
    q: "Do you guarantee that I will pass?",
    a: "No. Nobody can honestly promise that. What we promise is a clear picture of where you stand and a plan that spends your study time where it matters most.",
  },
  {
    q: "Is StudyOS affiliated with NCSBN?",
    a: "No. NCLEX and NCLEX-RN are registered trademarks of the National Council of State Boards of Nursing (NCSBN). StudyOS is an independent prep tool and is not affiliated with or endorsed by NCSBN. Practice questions are written by StudyOS, not taken from the real exam.",
  },
  {
    q: "What happens when I join the waitlist?",
    a: "We will email you when StudyOS opens up in your country and when there is important news. Your exam date and country are optional; they help us decide what to build first. No spam.",
  },
];

export function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="border-t border-border bg-surface py-16 md:py-24 lg:py-32"
    >
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
        {/* Stays beside the questions while a long answer is open. */}
        <div className="self-start lg:sticky lg:top-24">
          <SectionHeading id="faq-title" title="Questions, answered honestly" />
        </div>
        <FaqList items={FAQS} />
      </div>
    </section>
  );
}
