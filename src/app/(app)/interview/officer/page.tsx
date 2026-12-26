import Link from "next/link";
import { Meaning } from "@/components/exam/help-language";
import { HearIcon } from "@/components/exam/speech";
import { requireFullAccess } from "@/lib/billing/gate";
import { getT, pageMeta } from "@/lib/i18n/server";
import { OFFICER_LINES, type OfficerPart } from "@/lib/interview/script";

export const generateMetadata = pageMeta("What the officer says");

const TITLES: Record<OfficerPart, string> = {
  beginning: "The beginning",
  "about-you": "About you",
  "your-form": "Your Form N-400",
  words: "Words from the form",
  tests: "The tests and the end",
  between: "Between the questions",
};

/** Everything the officer says in the mock interview, to hear and understand before it counts. */
export default async function OfficerPage() {
  const [t] = await Promise.all([getT(), requireFullAccess()]);
  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <div>
        <h1 className="text-title-1 text-foreground">{t("What the officer says")}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("Hear each sentence and see what it means. If you don't understand the officer at the interview, you can ask them to say it again or in other words.")}
        </p>
      </div>
      {OFFICER_LINES.map(({ id, lines }) => (
        <section key={id} aria-labelledby={id}>
          <h2 id={id} className="text-title-2 text-foreground">
            {t(TITLES[id])}
          </h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {lines.map(({ text, meaning }) => (
              <li key={text} className="flex items-start gap-2 py-4">
                <div className="min-w-0 flex-1">
                  <p lang="en" className="text-reading text-foreground">
                    {text}
                  </p>
                  <Meaning text={text} source={false} className="mt-1" />
                  {meaning && (
                    <p className="mt-1 text-body text-muted">
                      <span lang="en" className="block">{meaning}</span>
                      {t(meaning) !== meaning && <span className="block text-foreground">{t(meaning)}</span>}
                    </p>
                  )}
                </div>
                <HearIcon text={text} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="max-w-prose text-small text-muted">
        {t("The questions are from the USCIS interview video, Form N-400 and the USCIS vocabulary self-test.")}
        {t.lang !== "en" && ` ${t("The translations are ours.")}`}{" "}
        <Link href="/interview" className="text-brand-text underline underline-offset-4">
          {t("Mock interview")}
        </Link>
      </p>
    </div>
  );
}
