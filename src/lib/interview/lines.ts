import { CIVICS_2008, CIVICS_2025, questionId, type CivicsVersion } from "@/lib/exam/civics";
import { WRITING } from "@/lib/exam/english-test";
import { FREE_SPEAKING, GREETING, PHRASES, SPEAKING_QUESTIONS, civicsIntro } from "./script";
import { CIVICS_RULES } from "./scores";

// What the officer says, one line at a time, so that a line can keep its recording. Pure.

/** Sentences of the free interview. */
export const FREE_READING = "Who was the first President?";
export const FREE_WRITING = "There are 50 stars on the flag.";

export type Line = {
  text: string;
  /** Known line: everybody hears the same recording. */
  id?: string;
  /** Written by the AI for this learner: proves to the server that it wrote it. */
  signature?: string;
};

/** Short hash of a text (cyrb53). A changed text gets a new id, so old recordings are never played for it. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const KNOWN = new Map(
  [
    GREETING,
    ...Object.values(PHRASES),
    civicsIntro(CIVICS_RULES.asked, false),
    ...[CIVICS_2025, CIVICS_2008].map((t) => civicsIntro(t.asked, true)),
    ...SPEAKING_QUESTIONS.flatMap((q) => [q.intro, q.text]).filter((t) => t !== undefined),
    ...WRITING,
  ].map((text) => [text, `t-${hash(text)}`]),
);
const BY_ID = new Map([...KNOWN].map(([text, id]) => [id, text]));

export const knownLines = (): Line[] => [...KNOWN].map(([text, id]) => ({ text, id }));
/** A line of the script. Any other text gets no id, and only the device's own voice can say it. */
export const line = (text: string): Line => ({ text, id: KNOWN.get(text) });
export const textOfLine = (id: string): string | undefined => BY_ID.get(id);

const QUESTION = "q-";
/** A civics question; its text comes from the database. */
export const questionLine = (questionId: string, stem: string): Line => ({ text: stem, id: `${QUESTION}${questionId}` });
export const questionOfLine = (id: string): string | null =>
  id.startsWith(QUESTION) ? id.slice(QUESTION.length) : null;

const ANSWER = "a-";
/** The official answer to a civics question, as it is read out: as many as the officer wants to hear. */
export function spokenAnswer({ accepted, need }: { accepted: readonly string[]; need: number }): string {
  const said = accepted
    .slice(0, Math.max(1, need))
    // "Six (6) years" says the number once. Other words in parentheses are read out too.
    .map((a) => a.replace(/\s*\([\d,]+\)/g, "").replace(/[()]/g, "").trim())
    .join(", ");
  return /[.?!]$/.test(said) ? said : `${said}.`;
}
/** Its address changes with the answer: names change, and some depend on the learner's state. */
export const answerLine = (questionId: string, text: string): Line => ({ text, id: `${ANSWER}${questionId}-${hash(text)}` });
export function questionOfAnswer(id: string): string | null {
  return /^a-([0-9a-f-]{36})-[0-9a-z]+$/.exec(id)?.[1] ?? null;
}

/** Civics questions of the free interview, by their official number. */
export const FREE_CIVICS: Record<CivicsVersion, readonly number[]> = { "2025": [2, 36, 78, 91, 120], "2008": [1, 54, 62, 74, 95] };
/** What the officer can say in the free interview: a short, fixed list. */
const FREE_LINES = new Set<string | undefined>([
  ...[
    GREETING,
    ...Object.values(PHRASES),
    civicsIntro(CIVICS_RULES.asked, false),
    ...SPEAKING_QUESTIONS.filter((q) => FREE_SPEAKING.includes(q.id)).flatMap((q) => [q.intro, q.text]),
    FREE_WRITING,
  ].flatMap((text) => (text ? [line(text).id] : [])),
  ...Object.entries(FREE_CIVICS).flatMap(([version, numbers]) =>
    numbers.map((n) => `${QUESTION}${questionId(version as CivicsVersion, n)}`),
  ),
]);
export const isFreeLine = (id: string): boolean => FREE_LINES.has(id);

export const textOf = (lines: readonly Line[]): string => lines.map((l) => l.text).join(" ");
