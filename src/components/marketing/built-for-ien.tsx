import { SectionHeading } from "./section-heading";

const REASONS = [
  {
    title: "Fair regional pricing",
    body: "Prices are set for where you live, so preparing in Manila, Kochi, Lagos, Nairobi or Kathmandu doesn't cost a US salary.",
  },
  {
    title: "Short sessions for shift workers",
    body: "Plans are split into blocks and sized to the minutes you choose. Study after a night shift, on a break or on your commute, and continue where you stopped.",
  },
  {
    title: "Explanations written for you",
    body: "Rationales are written for nurses trained outside the US. We're adding notes on where US practice, scope, units and drug names may differ from what you learned at home.",
  },
  {
    title: "Made for your phone",
    body: "Light pages for mobile data, with question layouts designed for small screens.",
  },
];

export function BuiltForIen() {
  return (
    <section
      aria-labelledby="ien-title"
      className="border-t border-border bg-surface py-16 md:py-24 lg:py-32"
    >
      <div className="page">
        <SectionHeading
          id="ien-title"
          title="You already know nursing. We help you pass the US exam."
          description="Most prep is built for US nursing students. StudyOS is built for nurses with real clinical experience abroad, who work shifts and study in their own time."
        />
        <dl className="mt-12 grid gap-x-16 gap-y-8 md:grid-cols-2">
          {REASONS.map((reason) => (
            <div key={reason.title} data-reveal="fade" className="border-t border-border pt-6">
              <dt className="text-title-3 text-foreground">{reason.title}</dt>
              <dd className="mt-2 max-w-prose text-body text-muted">{reason.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
