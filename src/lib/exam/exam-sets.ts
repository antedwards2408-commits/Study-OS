import { SENIOR_RULES, questionNumber, topicById, type CivicsTest, type TestRules } from "./civics";

// Which questions are in which practice test ("exam" in the code). Pure: no I/O.
//
// The exams are not stored. They are dealt out of the official list by a fixed rule, so
// "Practice test 3" is the same for everyone and the exams together cover nearly the whole list.

/** A question in the list of a test, without its text. */
export type PoolItem = {
  id: string;
  categoryId: string;
  difficulty: number;
  discrimination: number;
  caseStudyId: string | null;
  casePosition: number | null;
};

export const EXAM_FORMATS = ["standard", "senior"] as const;
export type ExamFormat = (typeof EXAM_FORMATS)[number];

/** The one test people can take without paying. The database checks it too: migration 0011. */
export const isFreeTest = (format: ExamFormat, number: number): boolean => format === "standard" && number === 1;

/** Questions the app can mark by itself: the answer doesn't depend on where someone lives. */
export const withoutLocal = (pool: PoolItem[], test: CivicsTest): PoolItem[] =>
  pool.filter((p) => !test.local.includes(questionNumber(p.id)));

export const rulesFor = (test: CivicsTest, format: ExamFormat): TestRules =>
  format === "senior" ? SENIOR_RULES : test;

/** Stable pseudo-random order: FNV-1a over the text. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** How many questions with fixed answers a format can draw on, and how many exams they make. */
export function examCount(test: CivicsTest, format: ExamFormat): number {
  const usable =
    format === "senior" ? test.senior.filter((n) => !test.local.includes(n)).length : test.bank - test.local.length;
  return Math.round(usable / rulesFor(test, format).asked);
}

/** Every practice test of a format, as lists of question ids. Exam 1 is index 0. */
export function examSets(pool: PoolItem[], test: CivicsTest, format: ExamFormat): string[][] {
  const { asked } = rulesFor(test, format);
  const usable = withoutLocal(pool, test).filter(
    (p) => format === "standard" || test.senior.includes(questionNumber(p.id)),
  );
  if (usable.length < asked) return [];
  const size = (id: string) => topicById(id)?.size ?? 0;
  // Dealt like cards, topic by topic, so each exam gets its share of every topic. The largest
  // topic goes last: that is where questions that don't fill another exam are left out.
  const deck = [...usable].sort(
    (a, b) =>
      size(a.categoryId) - size(b.categoryId) ||
      a.categoryId.localeCompare(b.categoryId) ||
      hash(a.id) - hash(b.id),
  );
  const sets: string[][] = Array.from({ length: Math.round(deck.length / asked) }, () => []);
  deck.slice(0, sets.length * asked).forEach((p, i) => sets[i % sets.length].push(p.id));
  return sets.map((set, n) => {
    // The last exams can be a few questions short: repeat some from other exams.
    const extra = deck.filter((p) => !set.includes(p.id)).slice(0, asked - set.length);
    return [...set, ...extra.map((p) => p.id)].sort((a, b) => hash(`${a}:${n}`) - hash(`${b}:${n}`));
  });
}
