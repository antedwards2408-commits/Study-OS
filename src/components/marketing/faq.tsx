import { ChevronDown } from "lucide-react";
import { SectionHeading } from "./section-heading";

const FAQS = [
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
    a: "You choose. Plans are built from 10 to 30 minute blocks so they fit around shifts, and you can stop and resume at any time.",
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
    a: "We will email you when StudyOS opens up in your country and when there is important news. Your exam date and country are optional; they help us decide what to build first. No spam, and you can unsubscribe at any time.",
  },
];

export function Faq() {
  return (
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="scroll-mt-20 border-t border-border bg-surface py-20 md:py-28"
    >
      <div className="mx-auto max-w-3xl px-4 md:px-8">
        <SectionHeading id="faq-title" eyebrow="FAQ" title="Questions, answered honestly" />
        <div className="mt-12 divide-y divide-border rounded-2xl border border-border bg-background">
          {FAQS.map((item) => (
            <details key={item.q} data-reveal className="group px-5 py-1 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-medium text-foreground">
                {item.q}
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="pb-5 text-sm leading-relaxed text-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
