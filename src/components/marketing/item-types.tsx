import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./section-heading";

function Mark({ on, round }: { on?: boolean; round?: boolean }) {
  return (
    <span
      className={cn(
        "inline-block h-3 w-3 shrink-0 border",
        round ? "rounded-full" : "rounded-[3px]",
        on ? "border-brand bg-brand" : "border-border-control bg-surface",
      )}
    />
  );
}

function Line({ w }: { w: string }) {
  return <span className="block h-1 rounded-full bg-fill-strong" style={{ width: w }} />;
}

function Choices({ selected, round }: { selected: number[]; round?: boolean }) {
  return (
    <div className="space-y-2">
      {["80%", "60%", "90%", "70%"].map((w, i) => (
        <div key={w} className="flex items-center gap-2">
          <Mark on={selected.includes(i)} round={round} />
          <Line w={w} />
        </div>
      ))}
    </div>
  );
}

const slot = "block h-3 w-9 rounded-[3px]";

const ITEMS: { name: string; body: string; visual: ReactNode }[] = [
  {
    name: "Multiple choice",
    body: "One best answer. Often tests what to do first and what you can delegate.",
    visual: <Choices selected={[1]} round />,
  },
  {
    name: "Select all that apply",
    body: "Partial credit for each correct choice, with points taken off for wrong ones.",
    visual: <Choices selected={[0, 2, 3]} />,
  },
  {
    name: "Matrix",
    body: "Sort findings or actions into columns, such as indicated or contraindicated.",
    visual: (
      <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2">
        {[0, 2, 1].map((col, row) => (
          <div key={row} className="contents">
            <Line w="90%" />
            {[0, 1, 2].map((c) => (
              <Mark key={c} on={c === col} round />
            ))}
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "Bowtie",
    body: "Choose the condition, the actions to take and what to monitor, in one question.",
    visual: (
      <div className="flex items-center gap-1">
        <div className="space-y-2">
          <span className={cn(slot, "bg-fill-strong")} />
          <span className={cn(slot, "bg-fill-strong")} />
        </div>
        <span className="h-px flex-1 bg-border-control" />
        <span className={cn(slot, "bg-brand")} />
        <span className="h-px flex-1 bg-border-control" />
        <div className="space-y-2">
          <span className={cn(slot, "bg-fill-strong")} />
          <span className={cn(slot, "bg-fill-strong")} />
        </div>
      </div>
    ),
  },
  {
    name: "Drag and drop",
    body: "Put steps in order, or drop the right words into a sentence.",
    visual: (
      <div className="space-y-1 pr-2">
        {["60%", "75%", "50%"].map((w, i) => (
          <div
            key={w}
            className={cn(
              "flex h-4 items-center rounded-[3px] border px-2",
              i === 1 ? "translate-x-2 border-brand bg-brand-soft" : "border-border bg-surface",
            )}
          >
            <Line w={w} />
          </div>
        ))}
      </div>
    ),
  },
  {
    name: "Highlight",
    body: "Select the parts of a nurse's note that matter most.",
    visual: (
      <div className="space-y-2">
        <Line w="100%" />
        <div className="flex items-center gap-1">
          <Line w="30%" />
          <span className="h-2 w-1/2 rounded-[2px] bg-brand" />
        </div>
        <Line w="85%" />
        <div className="flex items-center gap-1">
          <span className="h-2 w-2/5 rounded-[2px] bg-brand" />
          <Line w="40%" />
        </div>
      </div>
    ),
  },
];

const JUDGMENT_STEPS = [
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
      className="border-t border-border py-16 md:py-24 lg:py-32"
    >
      <div className="page">
        <SectionHeading
          id="item-types-title"
          title="Practice the question types you will see"
          description="Next Generation NCLEX questions test clinical judgment, not only recall. StudyOS includes these six formats."
        />

        <ul className="mt-12 border-b border-border">
          {ITEMS.map((item) => (
            <li
              key={item.name}
              data-reveal
              className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-6 gap-y-1 border-t border-border py-6 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_8rem] md:gap-x-8"
            >
              <h3 className="text-title-3 text-foreground">{item.name}</h3>
              <p className="col-start-1 text-body text-muted md:col-start-2">{item.body}</p>
              <div aria-hidden className="col-start-2 row-span-2 row-start-1 md:col-start-3 md:row-span-1">
                {item.visual}
              </div>
            </li>
          ))}
        </ul>

        <div data-reveal className="mt-16 grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-16">
          <div>
            <h3 className="text-title-2 text-foreground">Unfolding case studies</h3>
            <p className="mt-2 text-body text-muted">
              Linked questions follow one client as their condition changes. On the exam, case
              studies test these six steps of clinical judgment.
            </p>
          </div>
          <ol className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {JUDGMENT_STEPS.map((step, i) => (
              <li key={step} className="flex gap-4 border-t border-border py-4 text-body text-foreground">
                <span aria-hidden className="font-mono tabular-nums text-muted">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
