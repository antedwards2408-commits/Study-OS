import "server-only";

import { answerLine, questionLine, spokenAnswer, type Line } from "@/lib/interview/lines";
import { questionNumber, type CivicsTest } from "./civics";
import { withLocalAnswer } from "./local-answers";
import { questionsOf } from "./live-questions";

/** One question to listen to, and the official answer as it is read out. */
export type ListenItem = {
  id: string;
  question: Line;
  answer: Line;
  /** The answers that are read out, as they are on the official list. */
  answers: string[];
  missed: boolean;
  senior: boolean;
};

/** The whole list in the official order. `left` counts the questions without an answer yet: they depend on the state. */
export async function getListenItems(
  test: CivicsTest,
  results: ReadonlyMap<string, boolean | null>,
): Promise<{ items: ListenItem[]; left: number }> {
  const questions = await Promise.all((await questionsOf(test)).map(withLocalAnswer));
  const items = questions.flatMap((q) => {
    if (q.type !== "short_answer" || q.answer.accepted.length === 0) return [];
    const said = spokenAnswer({ accepted: q.answer.accepted, need: q.options.need });
    return [
      {
        id: q.id,
        question: questionLine(q.id, q.stem),
        answer: answerLine(q.id, said),
        answers: q.answer.accepted.slice(0, Math.max(1, q.options.need)),
        missed: results.get(q.id) === false,
        senior: test.senior.includes(questionNumber(q.id)),
      },
    ];
  });
  return { items, left: questions.length - items.length };
}
