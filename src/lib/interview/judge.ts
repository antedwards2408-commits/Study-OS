import { checkReading } from "@/lib/exam/english-test";
import { countMatches } from "@/lib/exam/short-answer";
import type { Verdict } from "@/lib/ai/officer";
import { line, type Line } from "./lines";
import {
  OATH,
  PHRASES,
  asksForHelp,
  asksToRepeat,
  givesUp,
  isPlainYesNo,
  refuses,
  saysNo,
  withoutQuestion,
  type SpeakingQuestion,
} from "./script";
import { REPEATS, type TurnResult } from "./state";

// What can be judged without the AI. The server asks here first, and the free interview has
// nothing else. Pure.

export type TurnReply =
  /** Nobody spoke. Nothing changes. */
  | { type: "silent"; /** Somebody spoke, but it was mostly a guess what they said. */ unclear?: boolean }
  | { type: "again"; heard: string; reply: Line[] }
  | { type: "answered"; reply: Line[]; turn: TurnResult };

export type Judged = {
  verdict: Verdict;
  reply: string;
  feedback?: string;
  unchecked?: boolean;
  /** Not what the learner's own form says. */
  mismatch?: boolean;
};

const { goOn: GO_ON, thanks: THANKS } = PHRASES;
export const sayAgain = (question: string) => `${PHRASES.sayAgain} ${question}`;
const repeat = (question: string) => `${PHRASES.ofCourse} ${question}`;

/** What the officer says, cut into lines that have a recording. Null when the words are the AI's own. */
export function knownReply(reply: string, question: Line): Line[] | null {
  const before = [PHRASES.sayAgain, PHRASES.ofCourse, PHRASES.different].find((p) => reply === `${p} ${question.text}`);
  if (before) return [line(before), question];
  const known = line(reply);
  return known.id ? [known] : null;
}

/** After a few repeats an officer goes on. */
export const settle = (j: Judged, repeated: number): Judged =>
  j.verdict === "again" && repeated >= REPEATS
    ? { verdict: "bad", reply: GO_ON, feedback: "Practice a short, clear answer to this one." }
    : j;

/** The answer isn't what the form says: the officer says so and asks again, then goes on. */
export const different = (question: string, repeated: number): Judged => ({
  verdict: repeated < REPEATS ? "again" : "bad",
  reply: repeated < REPEATS ? `${PHRASES.different} ${question}` : GO_ON,
  mismatch: true,
});

/** Yes or no on the form. USCIS has people write "N/A" for nothing. A name is a yes, also "No Van Tran". */
const formSaysNo = (form: string) =>
  /^\W*(no|none|never|nothing|n\/?a|not applicable|no other names?|i have none|i don['’]?t have any)?\W*$/i.test(form);

/** An answer about the learner that needs no AI. Null when it does. `form` is what their form says. */
export function quickSpeaking(
  question: SpeakingQuestion,
  heard: string,
  repeated: number,
  form?: string,
): Judged | null {
  const { id, text, meaning, yesNo } = question;
  if (!heard) return { verdict: "bad", reply: GO_ON };
  if (asksToRepeat(heard)) return { verdict: "again", reply: repeat(text) };
  if (id === OATH && !asksForHelp(heard) && refuses(heard))
    return {
      verdict: "bad",
      reply: GO_ON,
      feedback: "On the real interview the officer can only go on after you swear or affirm.",
    };
  if (meaning && givesUp(heard)) return { verdict: "bad", reply: GO_ON };
  if (yesNo && !asksForHelp(heard) && isPlainYesNo(heard)) {
    if (form && saysNo(heard) !== formSaysNo(form)) return different(text, repeated);
    return {
      verdict: "good",
      reply: id === OATH ? PHRASES.seated : THANKS,
      feedback: form ? "The same as on your form." : "A clear, short answer.",
    };
  }
  return null;
}

/** The rest of the answers about the learner, when there is no AI to ask. */
export function plainSpeaking({ text, meaning }: SpeakingQuestion, heard: string): Judged {
  if (asksForHelp(heard)) return { verdict: "again", reply: sayAgain(text) };
  if (meaning && countMatches([meaning], [heard]) > 0) return { verdict: "good", reply: THANKS };
  return { verdict: "good", reply: THANKS, unchecked: true };
}

export type CivicsQuestion = { stem: string; accepted: readonly string[]; need: number };

/** What was said, without the question: some questions contain an answer to themselves. */
export const civicsAnswer = (q: CivicsQuestion, heard: string) => withoutQuestion(q.stem, heard);
export const civicsMatches = (q: CivicsQuestion, said: string) => countMatches(q.accepted, [said]);

/** A civics answer that needs no AI. Null when it does. */
export function quickCivics(q: CivicsQuestion, heard: string): Judged | null {
  if (!heard || givesUp(heard)) return { verdict: "bad", reply: GO_ON };
  if (asksToRepeat(heard)) return { verdict: "again", reply: repeat(q.stem) };
  if (civicsMatches(q, civicsAnswer(q, heard)) >= q.need) return { verdict: "good", reply: PHRASES.correct };
  return null;
}

/** `missingLabel` is "Missing or different:" in the learner's language. */
export function readingTurn(sentence: string, heard: string, missingLabel: string): TurnReply {
  const { passed, missing } = checkReading(sentence, heard);
  return {
    type: "answered",
    reply: [line(passed ? PHRASES.good : THANKS)],
    turn: {
      part: "reading",
      question: sentence,
      heard,
      passed,
      feedback: passed ? "You said every important word." : `${missingLabel} ${missing.join(", ")}.`,
    },
  };
}
