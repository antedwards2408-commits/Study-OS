import { SectionHeading } from "./section-heading";

const STEPS = [
  {
    title: "Take a short diagnostic",
    body: "40 questions across all eight client-need categories show where you stand, without a full mock exam.",
  },
  {
    title: "Follow your daily plan",
    body: "Each day you get a session built from your weak areas and sized to the minutes you have. Past mistakes come back before you forget them.",
  },
  {
    title: "Watch your readiness",
    body: "After every session, your estimated chance of passing updates. You can see which categories are holding it back.",
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="border-t border-border bg-surface py-16 md:py-24 lg:py-32"
    >
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SectionHeading
          id="how-it-works-title"
          title="Diagnose, study, check. Repeat until ready."
          description="No giant question bank to work through. StudyOS decides what is worth your time today."
        />
        <ol className="border-b border-border">
          {STEPS.map((step, i) => (
            <li
              key={step.title}
              data-reveal="rule"
              className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 border-t border-border py-8"
            >
              <span aria-hidden className="font-mono text-title-3 tabular-nums text-muted">
                {i + 1}
              </span>
              <div>
                <h3 className="text-title-3 text-foreground">{step.title}</h3>
                <p className="mt-2 max-w-prose text-body text-muted">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
