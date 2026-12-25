import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { WRITING } from "@/lib/exam/english-test";
import { GREETING, PHRASES, SPEAKING_QUESTIONS, civicsIntro } from "./script";
import { CIVICS_RULES } from "./scores";

// What the officer says, one line at a time, so that a line can keep its recording. Pure.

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

export const textOf = (lines: readonly Line[]): string => lines.map((l) => l.text).join(" ");
