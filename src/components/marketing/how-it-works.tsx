import { SectionHeading } from "./section-heading";
import { getT } from "@/lib/i18n/server";

const STEPS = [
  {
    title: "Take a short diagnostic",
    body: "Try five official questions right now, without an account. Then take a full practice test and one mock interview for free, and see your weak topics.",
  },
  {
    title: "Follow your daily plan",
    body: "Each day you get a session built from your weak topics and sized to the minutes you have. Past mistakes come back before you forget them.",
  },
  {
    title: "Rehearse the real thing",
    body: "Take practice tests at the real length, then sit a mock interview out loud: your form, reading, writing and civics. You see which part still needs work.",
  },
];

export async function HowItWorks() {
  const t = await getT();
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="border-t border-border bg-surface py-16 md:py-24 lg:py-32"
    >
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SectionHeading
          id="how-it-works-title"
          title={t("Diagnose, study, check. Repeat until ready.")}
          description={t("You could read the whole official list again and again. PassN400 picks the part that is worth your time today.")}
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
                <h3 className="text-title-3 text-foreground">{t(step.title)}</h3>
                <p className="mt-2 max-w-prose text-body text-muted">{t(step.body)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
