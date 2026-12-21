import type { CSSProperties } from "react";
import { BookOpenCheck, Clock, Globe2, Smartphone } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Reason {
  icon: LucideIcon;
  title: string;
  body: string;
}

const REASONS: Reason[] = [
  {
    icon: Globe2,
    title: "Fair regional pricing",
    body: "Prices are set for where you live, so preparing in Manila, Kochi, Lagos, Nairobi or Kathmandu doesn't cost a US salary.",
  },
  {
    icon: Clock,
    title: "Short sessions for shift workers",
    body: "Plans built in 10 to 30 minute blocks. Study after a night shift, on a break, or on your commute, and pick up where you left off.",
  },
  {
    icon: BookOpenCheck,
    title: "Rationales written for you",
    body: "Rationales are written for nurses trained outside the US. We're adding notes on where US practice, scope, units and drug names may differ from what you learned at home.",
  },
  {
    icon: Smartphone,
    title: "Made for your phone",
    body: "Light pages that load fast on mobile data, with question layouts designed for small screens.",
  },
];

const COUNTRIES = ["Philippines", "India", "Nigeria", "Kenya", "Nepal", "Ghana", "Zimbabwe", "Jamaica"];

export function BuiltForIen() {
  return (
    <section
      aria-labelledby="ien-title"
      className="border-y border-border bg-slate-900 py-20 text-white md:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start">
          <div data-reveal className="lg:sticky lg:top-28">
            <p className="text-sm font-semibold uppercase tracking-wider text-violet-300">
              Built for internationally educated nurses
            </p>
            <h2 id="ien-title" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              You already know nursing. We help you pass the US exam.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-300">
              Most prep is built for US nursing students. StudyOS is built for
              nurses with real clinical experience abroad, working shifts and
              studying on their own time.
            </p>
            <ul className="mt-6 flex flex-wrap gap-2" aria-label="Countries we design for">
              {COUNTRIES.map((c) => (
                <li
                  key={c}
                  className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-slate-200"
                >
                  {c}
                </li>
              ))}
              <li className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-slate-400">
                and more
              </li>
            </ul>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {REASONS.map((reason, i) => {
              const Icon = reason.icon;
              return (
                <article
                  key={reason.title}
                  data-reveal
                  style={{ "--reveal-delay": `${(i % 2) * 110}ms` } as CSSProperties}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/20 text-violet-200 ring-1 ring-violet-400/30">
                    <Icon className="h-5 w-5" aria-hidden />
                  </div>
                  <h3 className="mt-4 font-semibold">{reason.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{reason.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

