import { testByVersion, type CivicsVersion } from "@/lib/exam/civics";
import type { Line } from "./lines";
import { OATH } from "./script";
import { CIVICS_RULES, PARTS, type InterviewPart, type InterviewScores } from "./scores";

// Where a mock interview is. Pure. See `forStorage` for what may stay in the browser tab.

export type InterviewPlan = {
  id: string;
  /** As long as the real interview: the oath, up to three sentences each, the official civics rules. */
  full: boolean;
  /** The one free interview: fixed questions, no AI. */
  free?: boolean;
  /** About the learner's own form, which their browser has. */
  own?: boolean;
  /** Ids of the questions about the learner and their form. */
  speaking: string[];
  /** One of these has to be right. */
  reading: string[];
  writing: string[];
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
  /** Not what the learner's own form says. */
  mismatch?: boolean;
  /** What their form says. Added in the browser, for the scorecard, and never kept. */
  form?: string;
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
  said: Line[];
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
  said: [],
  heard: "",
});

export type InterviewEvent =
  /** Not answered yet: the officer says it another way. */
  | { type: "again"; reply: Line[]; heard: string }
  | { type: "answered"; turn: TurnResult; reply: Line[] }
  | { type: "session"; sessionId: string }
  /** The civics answers the server has, after a reload or a lost reply. */
  | { type: "civics-sync"; turns: TurnResult[] }
  /** There is no civics question left to ask. */
  | { type: "civics-over" }
  /** The learner counts one of their own answers. */
  | { type: "accept"; turn: TurnResult }
  /** That answer means the civics test stopped too early. */
  | { type: "resume" };

const civicsRules = (plan: InterviewPlan): { asked: number; need: number } =>
  plan.full ? testByVersion(plan.test) : CIVICS_RULES;

/** Questions in a part, at most. */
export const partLength = (plan: InterviewPlan, part: InterviewPart): number =>
  part === "civics" ? civicsRules(plan).asked : plan[part].length;

/** How much of the interview is done, 0 to 1. Parts that ended early count as whole. */
export function progress(s: InterviewState): number {
  if (s.phase === "done") return 1;
  const lengths = PARTS.map((p) => partLength(s.plan, p));
  const at = PARTS.indexOf(s.phase);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return (sum(lengths.slice(0, at)) + s.index) / sum(lengths);
}

/** Enough answers for this part? Like a real officer, the full interview stops when the result is clear. */
function isOver(plan: InterviewPlan, part: InterviewPart, turns: TurnResult[]): boolean {
  const answers = turns.filter((t) => t.part === part);
  const right = answers.filter((t) => t.passed).length;
  if (answers.length >= partLength(plan, part)) return true;
  if (part === "reading" || part === "writing") return right > 0;
  if (part !== "civics" || !plan.full) return false;
  const { asked, need } = civicsRules(plan);
  return right >= need || answers.length - right > asked - need;
}

/** The full test stopped at too many wrong answers, and the learner has counted some of those since. */
export const canGoOn = (s: InterviewState): boolean =>
  s.phase === "done" && s.sessionId !== null && !isOver(s.plan, "civics", s.turns);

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
  if (e.type === "resume")
    return canGoOn(s)
      ? { ...s, phase: "civics", index: s.turns.filter((t) => t.part === "civics").length, repeated: 0, said: [], heard: "" }
      : s;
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
      return isOver(s.plan, s.phase, next.turns) ? nextPart(next) : { ...next, index: s.index + 1, repeated: 0 };
    }
    case "civics-sync": {
      if (s.phase !== "civics" || e.turns.length <= s.index) return s;
      const next = { ...s, turns: [...s.turns.filter((t) => t.part !== "civics"), ...e.turns], said: [], heard: "" };
      return isOver(s.plan, "civics", next.turns) ? nextPart(next) : { ...next, index: e.turns.length, repeated: 0 };
    }
    case "civics-over":
      return s.phase === "civics" ? nextPart(s) : s;
  }
}

export function scoresOf(s: InterviewState): InterviewScores {
  const of = (part: InterviewPart) => s.turns.filter((t) => t.part === part);
  const right = (part: InterviewPart) => of(part).filter((t) => t.passed).length;
  const rules = civicsRules(s.plan);
  const oath = s.plan.speaking.indexOf(OATH);
  return {
    ...(s.plan.full && { full: true }),
    ...(s.plan.free && { free: true }),
    speaking: {
      clear: right("speaking"),
      asked: s.plan.speaking.length,
      ...(oath >= 0 && { oath: of("speaking")[oath]?.passed ?? false }),
      unchecked: of("speaking").filter((t) => t.unchecked && t.passed).length,
    },
    reading: { passed: right("reading") > 0, tries: of("reading").length },
    writing: { passed: right("writing") > 0, tries: of("writing").length },
    // The full one stops early, so only what was really asked counts.
    civics: { correct: right("civics"), asked: s.plan.full ? of("civics").length : rules.asked, need: rules.need },
  };
}

/** What the browser tab keeps for a reload: nothing the learner said about themselves. */
export const forStorage = (s: InterviewState): InterviewState => ({
  ...s,
  said: [],
  heard: "",
  turns: s.turns.map((t) => (t.part === "speaking" ? { ...t, heard: undefined, feedback: undefined, form: undefined } : t)),
});
