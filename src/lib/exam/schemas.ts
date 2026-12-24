import { z } from "zod";
import type {
  CaseScenario,
  DeliverableQuestion,
  Question,
  QuestionResponse,
  QuestionRow,
  QuestionType,
} from "@/types/exam";

// Runtime validators for the jsonb payloads described in src/types/exam.ts.
// Use these at trust boundaries: reading questions from the DB (parseQuestion),
// and accepting learner responses from the browser (parseResponse).

const id = z.string().min(1);
const choice = z.object({ id, text: z.string() });
const idList = z.array(id);
const idMap = z.record(z.string(), idList);

const payloads = {
  mcq: {
    options: z.object({ choices: z.array(choice).min(2) }),
    answer: z.object({ correct: id }),
  },
  sata: {
    options: z.object({ choices: z.array(choice).min(2) }),
    answer: z.object({ correct: idList.min(1) }),
  },
  matrix: {
    options: z.object({
      rows: z.array(choice).min(1),
      columns: z.array(choice).min(2),
      multiple: z.boolean(),
    }),
    answer: z.object({ correct: idMap }),
  },
  bowtie: {
    options: z.object({
      conditions: z.array(choice).min(2),
      actions: z.array(choice).min(2),
      parameters: z.array(choice).min(2),
      actionCount: z.number().int().positive(),
      parameterCount: z.number().int().positive(),
    }),
    answer: z.object({ condition: id, actions: idList, parameters: idList }),
  },
  drag_drop: {
    options: z.object({
      mode: z.enum(["order", "cloze"]),
      tokens: z.array(choice).min(2),
      targets: z.array(z.object({ id, label: z.string() })).min(1),
      template: z.string().optional(),
    }),
    answer: z.object({ placements: z.record(z.string(), id) }),
  },
  highlight: {
    options: z.object({
      passage: z.array(z.object({ id, text: z.string(), selectable: z.boolean() })).min(1),
    }),
    answer: z.object({ correct: idList.min(1) }),
  },
  short_answer: {
    options: z.object({ need: z.number().int().min(1).max(5) }),
    answer: z.object({ accepted: z.array(z.string().min(1)), note: z.string().min(1).optional() }),
  },
} as const;

export const questionResponseSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("mcq"), selected: id.nullable() }),
  z.object({ type: z.literal("sata"), selected: idList }),
  z.object({ type: z.literal("matrix"), selections: idMap }),
  z.object({
    type: z.literal("bowtie"),
    condition: id.nullable(),
    actions: idList,
    parameters: idList,
  }),
  z.object({ type: z.literal("drag_drop"), placements: z.record(z.string(), id.nullable()) }),
  z.object({ type: z.literal("highlight"), selected: idList }),
  z.object({ type: z.literal("short_answer"), answers: z.array(z.string().max(500)).max(5) }),
]);

export const caseScenarioSchema = z.object({
  intro: z.string(),
  tabs: z.array(z.object({ id, title: z.string(), body: z.string() })),
});

/** Checks that every id in the answer key exists in the options. Returns problems found. */
function keyProblems(q: Question): string[] {
  const problems: string[] = [];
  const has = (ids: Iterable<string>, set: Set<string>, where: string) => {
    for (const x of ids) if (!set.has(x)) problems.push(`${where}: unknown id "${x}"`);
  };
  const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
  switch (q.type) {
    case "mcq":
      has([q.answer.correct], ids(q.options.choices), "answer.correct");
      break;
    case "sata":
      has(q.answer.correct, ids(q.options.choices), "answer.correct");
      break;
    case "matrix": {
      const rows = ids(q.options.rows);
      const cols = ids(q.options.columns);
      has(Object.keys(q.answer.correct), rows, "answer.correct rows");
      for (const r of rows) {
        const cells = q.answer.correct[r];
        if (!cells) problems.push(`answer.correct: row "${r}" has no key`);
        else {
          has(cells, cols, `answer.correct.${r}`);
          if (!q.options.multiple && cells.length !== 1)
            problems.push(`answer.correct.${r}: single-select row needs exactly 1 column`);
        }
      }
      break;
    }
    case "bowtie":
      has([q.answer.condition], ids(q.options.conditions), "answer.condition");
      has(q.answer.actions, ids(q.options.actions), "answer.actions");
      has(q.answer.parameters, ids(q.options.parameters), "answer.parameters");
      if (q.answer.actions.length !== q.options.actionCount)
        problems.push("answer.actions length must equal options.actionCount");
      if (q.answer.parameters.length !== q.options.parameterCount)
        problems.push("answer.parameters length must equal options.parameterCount");
      break;
    case "drag_drop": {
      const targets = ids(q.options.targets);
      has(Object.keys(q.answer.placements), targets, "answer.placements targets");
      has(Object.values(q.answer.placements), ids(q.options.tokens), "answer.placements tokens");
      for (const t of targets)
        if (!q.answer.placements[t]) problems.push(`answer.placements: target "${t}" has no key`);
      break;
    }
    case "highlight": {
      const selectable = new Set(q.options.passage.filter((s) => s.selectable).map((s) => s.id));
      has(q.answer.correct, selectable, "answer.correct");
      break;
    }
    case "short_answer":
      if (q.answer.accepted.length === 0 && !q.answer.note) problems.push("answer: no accepted answers and no note");
      if (q.answer.accepted.length > 0 && q.answer.accepted.length < q.options.need)
        problems.push("answer.accepted: fewer answers than options.need");
      break;
  }
  return problems;
}

export type ParseQuestionResult =
  | { ok: true; question: Question }
  | { ok: false; error: string };

/** Validates a raw questions row into the typed `Question` union. Never throws. */
export function safeParseQuestion(row: QuestionRow): ParseQuestionResult {
  const schema = payloads[row.type as QuestionType];
  if (!schema) return { ok: false, error: `unknown question type "${String(row.type)}"` };
  const options = schema.options.safeParse(row.options);
  if (!options.success) return { ok: false, error: `options: ${options.error.message}` };
  const answer = schema.answer.safeParse(row.answer);
  if (!answer.success) return { ok: false, error: `answer: ${answer.error.message}` };
  const question = { ...row, options: options.data, answer: answer.data } as Question;
  const problems = keyProblems(question);
  if (problems.length) return { ok: false, error: problems.join("; ") };
  return { ok: true, question };
}

/** Like safeParseQuestion but throws on invalid content. */
export function parseQuestion(row: QuestionRow): Question {
  const result = safeParseQuestion(row);
  if (!result.ok) throw new Error(`Invalid question ${row.id}: ${result.error}`);
  return result.question;
}

/** Validates an untrusted learner response (e.g. from a form/server action). Returns null if invalid. */
export function parseResponse(input: unknown): QuestionResponse | null {
  const result = questionResponseSchema.safeParse(input);
  return result.success ? (result.data as QuestionResponse) : null;
}

/** Validates case_studies.scenario. Returns null if invalid. */
export function parseCaseScenario(input: unknown): CaseScenario | null {
  const result = caseScenarioSchema.safeParse(input);
  return result.success ? result.data : null;
}

/** Strips the answer key, rationale and references so a question can be sent to the browser pre-answer. */
export function toDeliverable(question: Question): DeliverableQuestion {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { answer, rationale, references, ...rest } = question;
  return rest as DeliverableQuestion;
}
