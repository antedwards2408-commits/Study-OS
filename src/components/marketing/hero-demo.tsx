import type { CSSProperties } from "react";
import { Check, CircleCheck, Volume2 } from "lucide-react";
import { CIVICS_2025 } from "@/lib/exam/civics";
import { cn } from "@/lib/utils";
import { getT } from "@/lib/i18n/server";

const at = (ms: number) => ({ "--at": `${ms}ms` }) as CSSProperties;

/** Two short questions from the official 2025 list, each with one of its official answers. */
const CARDS = [
  { number: 2, question: "What is the supreme law of the land?", answer: "Constitution" },
  { number: 122, question: "Why does the flag have 50 stars?", answer: "Because there are 50 states" },
];

/** How long a card stays, and when things happen on it. All of it is over in under five seconds. */
const STAY = 2100;
const START = 500;
const moments = (i: number) => {
  const start = START + i * STAY;
  return { answer: start + 350, correct: start + 1050, point: start + 1150 };
};

const POINTS_BEFORE = CIVICS_2025.need - CARDS.length;

/**
 * The end of a test, played once: a question, an answer, "Correct", and the score reaches the pass
 * mark. Without motion it shows the last card and the passed test. For the eye only, so `inert`.
 */
export async function HeroDemo() {
  const t = await getT();
  return (
    <div
      inert
      className="enter-settle relative flex flex-col justify-between gap-10 overflow-clip rounded-[1.75rem] bg-brand p-5 pt-10 select-none sm:p-10 lg:min-h-[30rem]"
    >
      <div className="relative mx-auto w-full max-w-md">
        {/* The rest of the pile. */}
        <div aria-hidden className="absolute inset-x-8 -top-5 h-20 rounded-2xl bg-white/25" />
        <div aria-hidden className="absolute inset-x-4 -top-2.5 h-20 rounded-2xl bg-white/50" />
        <div className="relative grid">
          {CARDS.map(({ number, question, answer }, i) => {
            const time = moments(i);
            const last = i === CARDS.length - 1;
            return (
              <div
                key={number}
                className={cn(
                  "col-start-1 row-start-1 flex flex-col rounded-2xl bg-surface p-5 sm:p-6",
                  last ? "demo-next" : "demo-done z-10",
                )}
                style={at(START + (i + (last ? 0 : 1)) * STAY)}
              >
                <p className="text-small tabular-nums text-muted">
                  {t("Question {n} of {total}", { n: number, total: CIVICS_2025.bank })}
                </p>
                <p lang="en" className="mt-2 text-title-2 text-balance text-foreground">
                  <span className="block max-w-72">{question}</span>
                </p>
                <p className="mt-3 flex items-center gap-2 text-small font-medium text-brand-text">
                  <Volume2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                  {t("Hear the question")}
                </p>
                <p className="mt-6 text-small font-medium text-foreground">{t("Your answer")}</p>
                <div
                  lang="en"
                  className="mt-2 flex h-12 items-center rounded-xl border border-border-control px-4 text-body text-foreground"
                >
                  <span className="play-wipe" style={{ ...at(time.answer), "--time": "600ms" } as CSSProperties}>
                    {answer}
                  </span>
                </div>
                <p
                  className="enter-fade mt-4 flex items-center gap-2 text-title-3 text-success"
                  style={at(time.correct)}
                >
                  <CircleCheck className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                  {t("Correct")}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mx-auto w-full max-w-md text-white">
        <div className="flex min-h-8 items-center justify-between gap-4">
          <p className="text-small font-medium">{t("2025 test: 20 questions, pass with 12")}</p>
          <p
            className="enter flex shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-small font-medium text-success"
            style={{ ...at(moments(CARDS.length - 1).point + 250), "--rise": "8px" } as CSSProperties}
          >
            <Check className="h-4 w-4" strokeWidth={2} aria-hidden />
            {t("Passed")}
          </p>
        </div>
        {/* One mark for each question of the test. */}
        <div className="mt-3 flex gap-1">
          {Array.from({ length: CIVICS_2025.asked }, (_, i) => (
            <span key={i} className="h-2 flex-1 overflow-clip rounded-full bg-white/30">
              {i < CIVICS_2025.need && (
                <span
                  className={cn("block h-full rounded-full bg-surface", i >= POINTS_BEFORE && "play-pick")}
                  style={i >= POINTS_BEFORE ? at(moments(i - POINTS_BEFORE).point) : undefined}
                />
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
