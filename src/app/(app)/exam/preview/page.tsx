"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ItemRenderer } from "@/components/exam/items";
import { toDeliverable } from "@/lib/exam/schemas";
import type {
  HighlightQuestion,
  MatrixQuestion,
  McqQuestion,
  Question,
  QuestionResponse,
  SataQuestion,
} from "@/types/exam";

// Dev-only visual QA page for the exam item player. Hard-coded fixtures, no data access.
// Placeholder clinical content, not nurse-reviewed.

const base = {
  exam_id: "00000000-0000-4000-8000-000000000000",
  category_id: "00000000-0000-4000-8000-000000000000",
  case_study_id: null,
  case_position: null,
  references: [],
  difficulty: 0,
  discrimination: 1,
  status: "draft" as const,
  version: 1,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const mcq: McqQuestion = {
  ...base,
  id: "preview-mcq",
  type: "mcq",
  stem: "A client receiving furosemide reports muscle cramps and weakness. Which laboratory value should the nurse review first?",
  options: {
    choices: [
      { id: "a", text: "Serum sodium" },
      { id: "b", text: "Serum potassium" },
      { id: "c", text: "Serum calcium" },
      { id: "d", text: "Blood urea nitrogen" },
    ],
  },
  answer: { correct: "b" },
  rationale:
    "Furosemide is a loop diuretic that causes potassium loss. Muscle cramps and weakness are classic signs of hypokalemia, which can lead to dysrhythmias.",
};

const sata: SataQuestion = {
  ...base,
  id: "preview-sata",
  type: "sata",
  stem: "The nurse is caring for a client with suspected bacterial meningitis. Which actions should the nurse take?",
  options: {
    choices: [
      { id: "a", text: "Implement droplet precautions" },
      { id: "b", text: "Keep the room brightly lit" },
      { id: "c", text: "Assess for nuchal rigidity" },
      { id: "d", text: "Obtain blood cultures before antibiotics" },
      { id: "e", text: "Place the client in Trendelenburg position" },
    ],
  },
  answer: { correct: ["a", "c", "d"] },
  rationale:
    "Droplet precautions limit transmission; nuchal rigidity is a key assessment finding; cultures are drawn before antibiotics so the organism can be identified. A dim, quiet room reduces stimulation, and Trendelenburg raises intracranial pressure.",
};

const matrix: MatrixQuestion = {
  ...base,
  id: "preview-matrix",
  type: "matrix",
  stem: "For each assessment finding, indicate whether it is consistent with dehydration or fluid volume overload.",
  options: {
    multiple: false,
    columns: [
      { id: "dehy", text: "Dehydration" },
      { id: "over", text: "Fluid overload" },
    ],
    rows: [
      { id: "r1", text: "Bounding peripheral pulses" },
      { id: "r2", text: "Increased urine specific gravity" },
      { id: "r3", text: "Crackles in bilateral lung bases" },
      { id: "r4", text: "Poor skin turgor" },
    ],
  },
  answer: { correct: { r1: ["over"], r2: ["dehy"], r3: ["over"], r4: ["dehy"] } },
  rationale:
    "Bounding pulses and crackles reflect excess circulating volume. Concentrated urine (high specific gravity) and poor skin turgor reflect fluid deficit.",
};

const highlight: HighlightQuestion = {
  ...base,
  id: "preview-highlight",
  type: "highlight",
  stem: "Highlight the findings in the nurse's note that require immediate follow-up.",
  options: {
    passage: [
      { id: "s0", text: "0800: 78-year-old client admitted from a care facility. ", selectable: false },
      { id: "s1", text: "Temperature 39.1 °C (102.4 °F).", selectable: true },
      { id: "s2", text: " ", selectable: false },
      { id: "s3", text: "Oriented to person only; family reports this is new.", selectable: true },
      { id: "s4", text: " ", selectable: false },
      { id: "s5", text: "Skin warm and dry.", selectable: true },
      { id: "s6", text: " ", selectable: false },
      { id: "s7", text: "Blood pressure 86/50 mm Hg.", selectable: true },
      { id: "s8", text: " ", selectable: false },
      { id: "s9", text: "Reports mild burning on urination for 3 days.", selectable: true },
    ],
  },
  answer: { correct: ["s1", "s3", "s7"] },
  rationale:
    "Fever, new-onset confusion and hypotension together suggest sepsis and need immediate action. Warm dry skin and dysuria are expected with a urinary tract infection but are not the most urgent findings.",
};

const SAMPLES: Question[] = [mcq, sata, matrix, highlight];

function SamplePlayer({ sample }: { sample: Question }) {
  const [value, setValue] = useState<QuestionResponse | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [disabled, setDisabled] = useState(false);

  return (
    <Card className="flex flex-col gap-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="brand">{sample.type.toUpperCase()}</Badge>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={disabled}
            onChange={(e) => setDisabled(e.target.checked)}
            className="size-4 accent-[var(--brand)]"
          />
          Disabled
        </label>
      </div>

      <ItemRenderer
        question={toDeliverable(sample)}
        value={value}
        onChange={setValue}
        disabled={disabled}
        reveal={revealed ? { answer: sample.answer, rationale: sample.rationale } : null}
      />

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={() => {
            setValue(null);
            setRevealed(false);
          }}
        >
          Reset
        </Button>
        <Button onClick={() => setRevealed(true)} disabled={revealed}>
          Submit answer
        </Button>
      </div>

      <details className="text-xs text-muted">
        <summary className="cursor-pointer select-none">Response JSON</summary>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono">
          {JSON.stringify(value, null, 2)}
        </pre>
      </details>
    </Card>
  );
}

export default function ExamItemPreviewPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Exam item preview</h1>
        <p className="mt-1 text-sm text-muted">
          Dev-only visual QA for the question player. Placeholder content, not nurse-reviewed.
        </p>
      </div>
      {SAMPLES.map((sample) => (
        <SamplePlayer key={sample.id} sample={sample} />
      ))}
    </div>
  );
}
