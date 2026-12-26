import type { CivicsVersion } from "@/lib/exam/civics";
import { READING } from "@/lib/exam/english-test";
import { countMatches } from "@/lib/exam/short-answer";
import {
  civicsAnswer,
  plainSpeaking,
  quickCivics,
  quickSpeaking,
  readingTurn,
  settle,
  knownReply,
  sayAgain,
  type CivicsQuestion,
  type Judged,
  type TurnReply,
} from "./judge";
import { FREE_READING, FREE_WRITING, line, questionLine } from "./lines";
import {
  FREE_SPEAKING,
  OATH,
  PHRASES,
  asksForHelp,
  givesUp,
  speakingQuestion,
  type SpeakingQuestion,
} from "./script";
import type { InterviewPlan } from "./state";

// The one free interview: the same questions for everybody, a recorded officer, and answers
// checked in the browser. It never calls the AI, so it costs nothing. Pure.

const NOT_ON_THE_LIST = "We only compared this with the official list. If you meant the same, count it.";
const AGREES = /\b(yes|yeah|yep|i do|i will|i swear|swear|affirm|promise|of course|sure)\b/i;

/** An answer about the learner that isn't a plain yes or no. Nobody can check what is true about them. */
function freeSpeaking(question: SpeakingQuestion, heard: string): Judged {
  if (givesUp(heard)) return { verdict: "bad", reply: PHRASES.goOn };
  if (question.id === OATH && !asksForHelp(heard))
    return AGREES.test(heard)
      ? { verdict: "good", reply: PHRASES.seated }
      : { verdict: "again", reply: sayAgain(question.text) };
  const judged = plainSpeaking(question, heard);
  // "husband" is enough for "husband or wife".
  if (!question.meaning || !judged.unchecked) return judged;
  return countMatches(question.meaning.split(" or "), [heard]) > 0
    ? { verdict: "good", reply: PHRASES.thanks }
    : { verdict: "bad", reply: PHRASES.thanks, feedback: NOT_ON_THE_LIST };
}

export type FreeCivicsQuestion = CivicsQuestion & { id: string; note: string | null };

export const freePlan = (id: string, test: CivicsVersion): InterviewPlan => ({
  id,
  full: false,
  free: true,
  speaking: [...FREE_SPEAKING],
  reading: [FREE_READING],
  writing: [FREE_WRITING],
  test,
});

type Asked = { stage: "speaking" | "reading" | "civics"; item: string; repeated: number };

/** One answer. Empty means "I don't know". */
export function freeTurn(asked: Asked, heard: string, civics: readonly FreeCivicsQuestion[], missing: string): TurnReply {
  if (asked.stage === "reading" && READING.includes(asked.item)) return readingTurn(asked.item, heard, missing);
  if (asked.stage === "civics") {
    const question = civics.find((q) => q.id === asked.item);
    if (!question) throw new Error("Unknown question");
    const officer = questionLine(question.id, question.stem);
    const judged = settle(
      quickCivics(question, heard) ??
        (asksForHelp(heard)
          ? { verdict: "again", reply: sayAgain(question.stem) }
          : {
              verdict: "bad",
              reply: PHRASES.thanks,
              feedback: NOT_ON_THE_LIST,
            }),
      asked.repeated,
    );
    const reply = knownReply(judged.reply, officer) ?? [];
    if (judged.verdict === "again") return { type: "again", heard, reply };
    const passed = judged.verdict === "good";
    return {
      type: "answered",
      reply,
      turn: {
        part: "civics",
        question: question.stem,
        heard: passed ? heard : civicsAnswer(question, heard),
        passed,
        feedback: judged.feedback,
        official: { accepted: [...question.accepted], note: question.note ?? undefined, need: question.need },
        questionId: question.id,
      },
    };
  }
  const question = speakingQuestion(asked.item);
  if (!question) throw new Error("Unknown question");
  const { verdict, feedback, unchecked, reply } = settle(
    quickSpeaking(question, heard, asked.repeated) ?? freeSpeaking(question, heard),
    asked.repeated,
  );
  const lines = knownReply(reply, line(question.text)) ?? [];
  if (verdict === "again") return { type: "again", heard, reply: lines };
  return {
    type: "answered",
    reply: lines,
    turn: {
      part: "speaking",
      question: question.text,
      heard,
      passed: verdict === "good",
      feedback,
      unchecked,
      ...(question.meaning && { official: { accepted: [question.meaning], need: 1 } }),
    },
  };
}
