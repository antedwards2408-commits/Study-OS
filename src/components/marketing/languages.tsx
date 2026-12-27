"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/lang-provider";
import { ONE_QUESTION } from "@/lib/exam/one-question";
import { LANGUAGES, direction, type Lang } from "@/lib/i18n/languages";
import { cn } from "@/lib/utils";

/** One official question in every language. The one under the pointer is lit, and named below. */
export function Languages() {
  const t = useT();
  const [lit, setLit] = useState<Lang>(t.lang);
  return (
    <section id="languages" aria-labelledby="languages-title" className="wood py-14 md:py-20 lg:py-24">
      <div className="mx-auto max-w-[1400px] px-4 md:px-8 lg:px-12">
        <h2 id="languages-title" className="sr-only">
          {t("Languages")}
        </h2>
        <ul>
          {ONE_QUESTION.map(([lang, question]) => (
            <li key={lang}>
              <button
                type="button"
                lang={LANGUAGES[lang].tag}
                dir={direction(lang)}
                aria-pressed={lit === lang}
                onClick={() => setLit(lang)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setLit(lang)}
                className={cn(
                  "block w-full cursor-pointer py-[0.12em] text-start font-sans text-[clamp(1.3125rem,3.5vw,3.375rem)] leading-[1.2] font-[640] transition-colors duration-(--dur-fast)",
                  !["ar", "hi", "zh", "ko"].includes(lang) && "tracking-[-0.025em]",
                  lit === lang ? "text-wall" : "text-muted/70",
                )}
              >
                {question}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap justify-between gap-x-12 gap-y-3 border-t border-border pt-5 text-reading md:mt-11">
          <p aria-live="polite" className="font-semibold">
            <bdi lang={LANGUAGES[lit].tag}>{LANGUAGES[lit].name}</bdi>
          </p>
          <p className="max-w-[54ch]">
            {t("Every question comes with its meaning in your language. You learn the answers in English, because the test is in English.")}
          </p>
        </div>
      </div>
    </section>
  );
}
