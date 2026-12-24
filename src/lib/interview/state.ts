import type { CivicsVersion } from "@/lib/exam/civics";
import { CIVICS_RULES, PARTS, type InterviewPart, type InterviewScores } from "./scores";

// Where a mock interview is. Pure. See `forStorage` for what may stay in the browser tab.

export type InterviewPlan = {
  id: string;
  /** Ids of the questions about the learner and their form. */
  speaking: string[];
  reading: string;
  writing: string;
  /** Which civics list the questions come from. */
  test: CivicsVersion;
};

/** One finished question, for the scorecard. */
export type TurnResult = {
  part: InterviewPart;
  question: string;
  passed: boolean;
  /** What the learner said or wrote. */
  heard?: string;
  /** What was good, or how to do better. */
  feedback?: string;
  /** Counted as clear although the AI was not available to check. */
  unchecked?: boolean;
  /** Civics and words: the official answers. */
  official?: { accepted: string[]; note?: string; need: number };
  questionId?: string;
};

export type InterviewState = {
  plan: InterviewPlan;
  phase: InterviewPart | "done";
  /** Question of the current part. */
  index: number;
  /** Times the officer has said the current question another way. */
  repeated: number;
  sessionId: string | null;
  turns: TurnResult[];
  /** What the officer says before the next question. */
  said: string;
  /** What was heard last, so the learner can see it. */
  heard: string;
};

/** Times an officer says a question another way before going on. */
export const REPEATS = 2;

export const startState = (plan: InterviewPlan): InterviewState => ({
  plan,
  phase: "speaking",
  index: 0,
  repeated: 0,
  sessionId: null,
  turns: [],
  said: "",
  heard: "",
});

export type InterviewEvent =
  /** Not answered yet: the officer says it another way. */
  | { type: "again"; reply: string; heard: string }
  | { type: "answered"; turn: TurnResult; reply: string }
  | { type: "session"; sessionId: string }
  /** The civics answers the server has, after a reload or a lost reply. */
  | { type: "civics-sync"; turns: TurnResult[] }
  /** There is no civics question left to ask. */
  | { type: "civics-over" }
  /** The learner counts one of their own answers. */
  | { type: "accept"; turn: TurnResult };

const LENGTH: Record<InterviewPart, number> = { speaking: 3, reading: 1, writing: 1, civics: CIVICS_RULES.asked };

/** Questions in one interview, for the progress bar. */
export const TOTAL = PARTS.reduce((n, p) => n + LENGTH[p], 0);
export const asked = (s: InterviewState): number =>
  s.phase === "done" ? TOTAL : PARTS.slice(0, PARTS.indexOf(s.phase)).reduce((n, p) => n + LENGTH[p], 0) + s.index;
export const partLength = (part: InterviewPart): number => LENGTH[part];

const nextPart = (s: InterviewState): InterviewState => ({
  ...s,
  phase: s.phase === "done" ? "done" : (PARTS[PARTS.indexOf(s.phase) + 1] ?? "done"),
  index: 0,
  repeated: 0,
});

export function step(s: InterviewState, e: InterviewEvent): InterviewState {
  if (e.type === "accept")
    return {
      ...s,
      turns: s.turns.map((t) => (t === e.turn ? { ...t, passed: true, feedback: "You counted this one." } : t)),
    };
  if (e.type === "session") return { ...s, sessionId: e.sessionId };
  if (s.phase === "done") return s;
  switch (e.type) {
    case "again":
      return { ...s, repeated: s.repeated + 1, said: e.reply, heard: e.heard };
    case "answered": {
      if (e.turn.part !== s.phase) return s;
      const next = {
        ...s,
        turns: [...s.turns, e.turn],
        said: e.reply,
        heard: s.phase === "writing" ? "" : (e.turn.heard ?? ""),
      };
      return s.index + 1 < LENGTH[s.phase] ? { ...next, index: s.index + 1, repeated: 0 } : nextPart(next);
    }
    case "civics-sync": {
      if (s.phase !== "civics" || e.turns.length <= s.index) return s;
      const next = { ...s, turns: [...s.turns.filter((t) => t.part !== "civics"), ...e.turns], said: "", heard: "" };
      return e.turns.length < LENGTH.civics ? { ...next, index: e.turns.length, repeated: 0 } : nextPart(next);
    }
    case "civics-over":
      return s.phase === "civics" ? nextPart(s) : s;
  }
}

export function scoresOf(s: InterviewState): InterviewScores {
  const of = (part: InterviewPart) => s.turns.filter((t) => t.part === part);
  const right = (part: InterviewPart) => of(part).filter((t) => t.passed).length;
  return {
    speaking: {
      clear: right("speaking"),
      asked: s.plan.speaking.length,
      unchecked: of("speaking").filter((t) => t.unchecked && t.passed).length,
    },
    reading: { passed: right("reading") > 0, tries: 1 },
    writing: { passed: right("writing") > 0, tries: 1 },
    civics: { correct: right("civics"), asked: CIVICS_RULES.asked, need: CIVICS_RULES.need },
  };
}

/** What the browser tab keeps for a reload: nothing the learner said about themselves. */
export const forStorage = (s: InterviewState): InterviewState => ({
  ...s,
  said: "",
  heard: "",
  turns: s.turns.map((t) => (t.part === "speaking" ? { ...t, heard: undefined, feedback: undefined } : t)),
});
