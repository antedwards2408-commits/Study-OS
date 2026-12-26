import { getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/** Who may take the civics test in their own language. USCIS, "Exceptions and Accommodations". */
export async function OwnLanguageRule({ className }: { className?: string }) {
  const t = await getT();
  return (
    <section aria-labelledby="own-language" className={cn("rounded-2xl border border-border bg-surface p-6", className)}>
      <h2 id="own-language" className="text-title-3 text-foreground">
        {t("Can you take the test in your own language?")}
      </h2>
      <p className="mt-2 max-w-prose text-body text-foreground">
        {t("Most people take it in English. You don't need the English test, and may take the civics test in your own language, if on the day you file Form N-400 you are:")}
      </p>
      <ul className="mt-2 list-disc space-y-1 ps-5 text-body text-foreground">
        <li>{t("50 or older and have been a permanent resident for 20 years, or")}</li>
        <li>{t("55 or older and have been a permanent resident for 15 years.")}</li>
      </ul>
      <p className="mt-2 max-w-prose text-body text-muted">
        {t("Then bring an interpreter who is fluent in English and in your language. People with a disability can ask for an exception with Form N-648.")}
      </p>
      <p className="mt-2 text-small">
        <a
          href="https://www.uscis.gov/citizenship/exceptions-and-accommodations"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-brand-text underline underline-offset-4"
        >
          {t("Read the rules at uscis.gov")}
        </a>
      </p>
    </section>
  );
}
