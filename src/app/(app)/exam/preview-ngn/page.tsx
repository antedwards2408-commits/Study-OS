"use client";

// Dev-only preview of the Next Generation NCLEX item components with
// hard-coded fixtures. Placeholder clinical content — not reviewed.

import { useState } from "react";
import { BowtieItem } from "@/components/exam/items/bowtie";
import { DragDropItem } from "@/components/exam/items/drag-drop";
import { CaseStudyPanel } from "@/components/exam/case-study-panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type {
  BowtieAnswer,
  BowtieResponse,
  CaseScenario,
  DeliverableQuestion,
  DragDropAnswer,
  DragDropResponse,
} from "@/types/exam";

type Deliverable<T extends DeliverableQuestion["type"]> = Extract<DeliverableQuestion, { type: T }>;

const BASE = {
  exam_id: "a0000000-0000-4000-8000-000000000001",
  category_id: "c0000000-0000-4000-8000-000000000008",
  difficulty: 0,
  discrimination: 1,
  status: "live" as const,
  version: 1,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const SCENARIO: CaseScenario = {
  intro:
    "A 68-year-old client is admitted to the medical unit from the emergency department with shortness of breath and bilateral lower-extremity edema. History of hypertension and myocardial infarction 3 years ago.",
  tabs: [
    {
      id: "notes",
      title: "Nurses' Notes",
      body:
        "0800: Client reports increasing dyspnea over 3 days, now unable to lie flat; sleeps on 3 pillows. Crackles auscultated bilaterally to mid-lung fields. 3+ pitting edema to both ankles. Client is anxious and restless.\n\n0830: Weight 4 kg above the client's reported baseline. Jugular venous distention noted at 45 degrees.",
    },
    {
      id: "vitals",
      title: "Vital Signs",
      body:
        "Time    T(°C)  HR   RR   BP        SpO2\n0800    36.9   112  28   168/96    88% RA\n0830    37.0   116  30   172/98    91% 2 L NC",
    },
    {
      id: "labs",
      title: "Laboratory Results",
      body:
        "Test               Result     Reference\nBNP                1,450      < 100 pg/mL\nPotassium          3.4        3.5–5.0 mEq/L\nSodium             133        135–145 mEq/L\nCreatinine         1.4        0.6–1.2 mg/dL\nTroponin I         0.02       < 0.04 ng/mL",
    },
    {
      id: "orders",
      title: "Orders",
      body:
        "• Furosemide 40 mg IV now, then twice daily\n• Oxygen to maintain SpO2 ≥ 92%\n• Strict intake and output\n• Daily weight before breakfast\n• Potassium chloride 20 mEq PO once\n• Fluid restriction 1.5 L/day\n• Chest x-ray, portable",
    },
  ],
};

const BOWTIE: Deliverable<"bowtie"> = {
  ...BASE,
  id: "preview-bowtie",
  case_study_id: "preview-case",
  case_position: 2,
  type: "bowtie",
  stem:
    "The nurse is reviewing the client's assessment data. Complete the diagram by selecting the condition the client is most likely experiencing, 2 actions the nurse should take to address that condition, and 2 parameters the nurse should monitor to assess the client's progress.",
  options: {
    conditions: [
      { id: "c1", text: "Acute decompensated heart failure" },
      { id: "c2", text: "Pneumonia" },
      { id: "c3", text: "Pulmonary embolism" },
      { id: "c4", text: "Acute kidney injury" },
    ],
    actions: [
      { id: "a1", text: "Place the client in high-Fowler's position" },
      { id: "a2", text: "Administer IV furosemide as prescribed" },
      { id: "a3", text: "Encourage oral fluids of 3 L/day" },
      { id: "a4", text: "Prepare for thrombolytic therapy" },
      { id: "a5", text: "Obtain sputum culture" },
    ],
    parameters: [
      { id: "p1", text: "Daily weight" },
      { id: "p2", text: "Lung sounds" },
      { id: "p3", text: "Temperature" },
      { id: "p4", text: "Serum glucose" },
      { id: "p5", text: "D-dimer" },
    ],
    actionCount: 2,
    parameterCount: 2,
  },
};
const BOWTIE_KEY: { answer: BowtieAnswer; rationale: string } = {
  answer: { condition: "c1", actions: ["a1", "a2"], parameters: ["p1", "p2"] },
  rationale:
    "Orthopnea, bilateral crackles, JVD, edema, weight gain and an elevated BNP indicate fluid volume overload from decompensated heart failure. High-Fowler's position eases breathing and a loop diuretic removes excess fluid. Daily weight and lung sounds best show whether the fluid overload is resolving.",
};

const ORDER: Deliverable<"drag_drop"> = {
  ...BASE,
  id: "preview-order",
  case_study_id: null,
  case_position: null,
  type: "drag_drop",
  stem: "Place the steps for administering IV furosemide to this client in the order the nurse should perform them.",
  options: {
    mode: "order",
    tokens: [
      { id: "t1", text: "Verify the prescription and check the client's potassium level" },
      { id: "t2", text: "Identify the client using two identifiers" },
      { id: "t3", text: "Assess IV site patency" },
      { id: "t4", text: "Administer slowly over 1–2 minutes" },
      { id: "t5", text: "Monitor urine output and blood pressure" },
    ],
    targets: [
      { id: "s1", label: "1" },
      { id: "s2", label: "2" },
      { id: "s3", label: "3" },
      { id: "s4", label: "4" },
      { id: "s5", label: "5" },
    ],
  },
};
const ORDER_KEY: { answer: DragDropAnswer; rationale: string } = {
  answer: { placements: { s1: "t1", s2: "t2", s3: "t3", s4: "t4", s5: "t5" } },
  rationale:
    "Verify the order and the potassium level first (furosemide causes hypokalemia; this client's K+ is already low), identify the client, confirm the IV is patent, give the drug slowly to prevent ototoxicity, then evaluate the response.",
};

const CLOZE: Deliverable<"drag_drop"> = {
  ...BASE,
  id: "preview-cloze",
  case_study_id: "preview-case",
  case_position: 3,
  type: "drag_drop",
  stem: "Complete the sentence by dragging the options into the blanks.",
  options: {
    mode: "cloze",
    template:
      "The client is at highest risk for [[b1]] because of the prescribed [[b2]], so the nurse should monitor the client's [[b3]].",
    tokens: [
      { id: "x1", text: "hypokalemia" },
      { id: "x2", text: "hyperkalemia" },
      { id: "x3", text: "loop diuretic" },
      { id: "x4", text: "fluid restriction" },
      { id: "x5", text: "cardiac rhythm" },
      { id: "x6", text: "temperature" },
    ],
    targets: [
      { id: "b1", label: "Complication" },
      { id: "b2", label: "Therapy" },
      { id: "b3", label: "Assessment" },
    ],
  },
};
const CLOZE_KEY: { answer: DragDropAnswer; rationale: string } = {
  answer: { placements: { b1: "x1", b2: "x3", b3: "x5" } },
  rationale:
    "Loop diuretics waste potassium. Hypokalemia (already 3.4 mEq/L) predisposes the client to dysrhythmias, so continuous cardiac monitoring is a priority.",
};

export default function PreviewNgnPage() {
  const [bowtie, setBowtie] = useState<BowtieResponse | null>(null);
  const [order, setOrder] = useState<DragDropResponse | null>(null);
  const [cloze, setCloze] = useState<DragDropResponse | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [locked, setLocked] = useState(false);

  if (process.env.NODE_ENV === "production") {
    return <p className="text-sm text-muted">This preview is only available in development.</p>;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold text-foreground">NGN item preview</h1>
            <Badge tone="warning">Dev only</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            Bowtie, drag-and-drop (order + cloze) and case study panel with placeholder fixtures.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setLocked((l) => !l)}>
            {locked ? "Enable" : "Disable"}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setRevealed((r) => !r)}>
            {revealed ? "Hide answers" : "Reveal answers"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setBowtie(null);
              setOrder(null);
              setCloze(null);
              setRevealed(false);
            }}
          >
            Reset
          </Button>
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Case study + bowtie</h2>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <CaseStudyPanel scenario={SCENARIO} position={2} total={6} />
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <BowtieItem
              question={BOWTIE}
              value={bowtie}
              onChange={setBowtie}
              disabled={locked}
              reveal={revealed ? BOWTIE_KEY : null}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Drag and drop — order</h2>
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
          <DragDropItem
            question={ORDER}
            value={order}
            onChange={setOrder}
            disabled={locked}
            reveal={revealed ? ORDER_KEY : null}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Drag and drop — cloze</h2>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <CaseStudyPanel scenario={SCENARIO} position={3} total={6} />
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <DragDropItem
              question={CLOZE}
              value={cloze}
              onChange={setCloze}
              disabled={locked}
              reveal={revealed ? CLOZE_KEY : null}
            />
          </div>
        </div>
      </section>

      <details className="rounded-2xl border border-border bg-surface p-4 text-xs text-muted">
        <summary className="cursor-pointer font-medium text-foreground">Current responses</summary>
        <pre className="mt-2 overflow-x-auto">{JSON.stringify({ bowtie, order, cloze }, null, 2)}</pre>
      </details>
    </div>
  );
}
