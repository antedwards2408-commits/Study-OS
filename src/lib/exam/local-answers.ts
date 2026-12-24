import "server-only";

import { getOfficials } from "@/lib/gov/officials";
import type { StateOfficials } from "@/lib/gov/officials";
import type { HomeState } from "@/lib/gov/states";
import type { Person } from "@/lib/gov/parse";
import { getLearnerSettings } from "@/lib/learner/settings";
import type { Question } from "@/types/exam";
import { CIVICS_2008, CIVICS_2025, questionId } from "./civics";

// The four questions whose answer depends on where the learner lives. Once they have picked a
// state, the app knows the answers and can check these like any other question.

/** Their numbers on the 2025 and on the 2008 list. */
export const LOCAL = { senators: [23, 20], representative: [29, 23], governor: [61, 43], capital: [62, 44] } as const;
export type LocalKind = keyof typeof LOCAL;

const KIND_BY_ID = new Map(
  Object.entries(LOCAL).flatMap(([kind, [n2025, n2008]]) => [
    [questionId(CIVICS_2025.version, n2025), kind as LocalKind] as const,
    [questionId(CIVICS_2008.version, n2008), kind as LocalKind] as const,
  ]),
);

/** Which of the four local questions this is, if any. */
export const localKind = (questionId: string): LocalKind | undefined => KIND_BY_ID.get(questionId);

/** The last name is enough: words in parentheses are optional to the checker. */
const lenient = ({ name, last }: Person) => {
  const at = name.lastIndexOf(last);
  const optional = (part: string) => (part ? `(${part})` : "");
  return [optional(name.slice(0, at).trim()), last, optional(name.slice(at + last.length).replace(/^[,\s]+/, ""))]
    .filter(Boolean)
    .join(" ");
};

/** Official answers for one state, or none when they can't be known for certain. */
export function localAnswers(kind: LocalKind, state: HomeState, officials: StateOfficials): string[] {
  switch (kind) {
    case "capital":
      return state.capital ? [state.capital] : [];
    case "governor":
      return officials.governor ? [lenient(officials.governor)] : [];
    case "senators":
      return (officials.senators ?? []).map(lenient);
    case "representative": {
      // With more than one district we don't know which is theirs.
      const all = officials.representatives ?? [];
      return all.length === 1 && all[0].name ? [lenient(all[0])] : [];
    }
  }
}

/** Fills in the learner's own state on a question that depends on it. Others come back as they are. */
export async function withLocalAnswer(question: Question): Promise<Question> {
  const kind = localKind(question.id);
  if (!kind || question.type !== "short_answer") return question;
  const { state } = await getLearnerSettings();
  // D.C. and the territories have special answers, which the official note explains.
  if (!state || (state.kind !== "state" && kind !== "capital")) return question;
  const accepted = localAnswers(kind, state, await getOfficials(state.code, kind));
  if (accepted.length === 0) return question;
  return {
    ...question,
    answer: { accepted, note: `For ${state.name}. You can change your state on the Your state page.` },
  };
}
