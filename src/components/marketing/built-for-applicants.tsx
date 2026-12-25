import { SectionHeading } from "./section-heading";
import { getT } from "@/lib/i18n/server";

const REASONS = [
  {
    title: "Official questions only",
    body: "Every question and answer comes from the lists USCIS publishes. We don't write our own, and we don't add made-up answer choices.",
  },
  {
    title: "Practice out loud, with an officer",
    body: "Hear each question and say your answer, the way the test works. In the mock interview an AI officer repeats and explains when you ask.",
  },
  {
    title: "The right test for your filing date",
    body: "Applications filed on or after October 20, 2025 use the 2025 test. Earlier ones use the 2008 test. Tell us when you filed and you practice the right one.",
  },
  {
    title: "Your state's answers",
    body: "Pick your state and see its governor, senators and capital, looked up every day from official lists.",
  },
  {
    title: "In your language",
    body: "Choose your language at the top of the page. The tutor explains in it too. If you read Spanish, you can also see the official USCIS Spanish text where there is one. The test itself stays in English.",
  },
  {
    title: "Short sessions on your phone",
    body: "Choose how many minutes you have each day. Stop when you need to and go on where you left off.",
  },
];

export async function BuiltForApplicants() {
  const t = await getT();
  return (
    <section
      aria-labelledby="applicants-title"
      className="border-t border-border bg-surface py-16 md:py-24 lg:py-32"
    >
      <div className="page">
        <SectionHeading
          id="applicants-title"
          title={t("You've come a long way. This is one of the last steps.")}
          description={t("PassN400 is for people applying to become US citizens who study around work and family, often in their second or third language.")}
        />
        <dl className="mt-12 grid gap-x-16 gap-y-8 md:grid-cols-2">
          {REASONS.map((reason) => (
            <div key={reason.title} data-reveal="fade" className="border-t border-border pt-6">
              <dt className="text-title-3 text-foreground">{t(reason.title)}</dt>
              <dd className="mt-2 max-w-prose text-body text-muted">{t(reason.body)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
