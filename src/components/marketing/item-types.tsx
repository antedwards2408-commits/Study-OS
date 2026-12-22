import type { CSSProperties, ReactNode } from "react";
import { SectionHeading } from "./section-heading";

interface ItemType {
  name: string;
  body: string;
  visual: ReactNode;
}

function Box({ on, round }: { on?: boolean; round?: boolean }) {
  return (
    <span
      className={`inline-block h-3 w-3 shrink-0 border ${round ? "rounded-full" : "rounded-[3px]"} ${
        on ? "border-brand bg-brand" : "border-slate-300 bg-white"
      }`}
    />
  );
}

function Line({ w }: { w: string }) {
  return <span className="block h-1.5 rounded-full bg-slate-200" style={{ width: w }} />;
}

const ITEMS: ItemType[] = [
  {
    name: "Multiple choice",
    body: "Single best answer, with the prioritization and delegation traps the exam loves.",
    visual: (
      <div className="space-y-1.5">
        {[false, true, false, false].map((on, i) => (
          <div key={i} className="flex items-center gap-2">
            <Box on={on} round />
            <Line w={["70%", "55%", "80%", "60%"][i]} />
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "Select all that apply",
    body: "Partial-credit scoring, just like the real exam, so you learn which options cost you.",
    visual: (
      <div className="space-y-1.5">
        {[true, false, true, true].map((on, i) => (
          <div key={i} className="flex items-center gap-2">
            <Box on={on} />
            <Line w={["65%", "75%", "50%", "70%"][i]} />
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "Matrix / grid",
    body: "Sort findings or actions across columns such as indicated, not indicated or contraindicated.",
    visual: (
      <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-2 gap-y-1.5">
        {[0, 2, 1].map((col, row) => (
          <div key={row} className="contents">
            <Line w="90%" />
            {[0, 1, 2].map((c) => (
              <Box key={c} on={c === col} round />
            ))}
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "Bowtie",
    body: "Pick the condition, the actions to take and the parameters to monitor, all in one item.",
    visual: (
      <div className="flex items-center justify-between gap-1">
        <div className="space-y-1">
          <span className="block h-3 w-10 rounded bg-violet-100" />
          <span className="block h-3 w-10 rounded bg-violet-100" />
        </div>
        <span className="h-px flex-1 bg-slate-300" />
        <span className="block h-5 w-12 rounded-md bg-brand" />
        <span className="h-px flex-1 bg-slate-300" />
        <div className="space-y-1">
          <span className="block h-3 w-10 rounded bg-sky-100" />
          <span className="block h-3 w-10 rounded bg-sky-100" />
        </div>
      </div>
    ),
  },
  {
    name: "Drag and drop",
    body: "Ordered-response and cloze items: put steps in sequence or drop the right words into place.",
    visual: (
      <div className="space-y-1.5">
        {["1", "2", "3"].map((n, i) => (
          <div
            key={n}
            className={`flex items-center gap-2 rounded-md border px-2 py-1 ${
              i === 1 ? "translate-x-2 border-brand/40 bg-brand-soft shadow-sm" : "border-border bg-white"
            }`}
          >
            <span className="text-[10px] font-semibold text-muted">{n}</span>
            <Line w={["60%", "75%", "50%"][i]} />
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "Highlight",
    body: "Select the parts of a nurse's note or chart that matter, the way real clinical cues appear.",
    visual: (
      <p className="text-[11px] leading-relaxed text-slate-400">
        Client alert, oriented.{" "}
        <mark className="rounded bg-amber-200/80 px-0.5 text-slate-700">RR 28, SpO₂ 89%</mark>{" "}
        on room air. Skin warm.{" "}
        <mark className="rounded bg-amber-200/80 px-0.5 text-slate-700">New confusion</mark> since
        noon.
      </p>
    ),
  },
];

const CJ_STEPS = [
  "Recognize cues",
  "Analyze cues",
  "Prioritize hypotheses",
  "Generate solutions",
  "Take action",
  "Evaluate outcomes",
];

export function ItemTypes() {
  return (
    <section
      id="item-types"
      aria-labelledby="item-types-title"
      className="scroll-mt-20 py-20 md:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <SectionHeading
          id="item-types-title"
          eyebrow="Next Generation NCLEX"
          title="Practice the question types you will actually see"
          description="Next Gen items test clinical judgment, not just recall. StudyOS covers every format, plus unfolding case studies."
        />

        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ITEMS.map((item, i) => (
            <article
              key={item.name}
              data-reveal
              style={{ "--reveal-delay": `${(i % 3) * 90}ms` } as CSSProperties}
              className="group rounded-2xl border border-border bg-surface p-5 transition-transform duration-300 hover:-translate-y-1"
            >
              <div className="flex h-24 items-center rounded-xl border border-border bg-background px-4">
                <div className="w-full">{item.visual}</div>
              </div>
              <h3 className="mt-4 font-semibold text-foreground">{item.name}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.body}</p>
            </article>
          ))}
        </div>

        <div
          data-reveal
          className="mt-6 overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-br from-brand to-violet-500 p-6 text-white md:p-8"
        >
          <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-center">
            <div>
              <h3 className="text-xl font-semibold">Unfolding case studies</h3>
              <p className="mt-2 text-sm leading-relaxed text-violet-100">
                Six linked questions follow one client as their condition
                changes, walking through each step of clinical judgment.
              </p>
            </div>
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CJ_STEPS.map((step, i) => (
                <li
                  key={step}
                  className="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm ring-1 ring-white/15"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-brand-text">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
