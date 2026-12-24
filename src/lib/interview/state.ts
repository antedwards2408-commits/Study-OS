import type { InterviewScores } from "./scores";
import { civicsOver } from "./scores";

// Where a mock interview is. Pure, and holds no answers about the learner's own application,
// so it can be kept in the browser tab when the page reloads.

export type Phase = "speaking" | "civics" | "reading" | "writing" | "done";

export type InterviewPlan = {
  id: string;
  /** Ids of speaking questions. */
  speaking: string[];
  reading: string[];
  writing: string[];
  rules: { asked: number; need: number };
};

/** A civics answer the check didn't match; the learner may count it at the end. */
export type MissedAnswer = {
  questionId: string;
  stem: string;
  answers: string[];
  accepted: string[];
  note?: string;
  need: number;
};

export type InterviewState = {
  plan: InterviewPlan;
  phase: Phase;
  /** Question or sentence of the current part. */
  index: number;
  /** Times the current speaking question was not understood. */
  unclear: number;
  clear: number;
  /** Counted as clear although the AI was not available to check. */
  unchecked: number;
  sessionId: string | null;
  correct: number;
  wrong: number;
  missed: MissedAnswer[];
  reading: { passed: boolean; tries: number };
  writing: { passed: boolean; tries: number };
  /** What the officer says before the next question. */
  said: string;
};

/** Times an officer says a question another way before going on. */
export const REPHRASES = 2;

export const startState = (plan: InterviewPlan): InterviewState => ({
  plan,
  phase: "speaking",
  index: 0,
  unclear: 0,
  clear: 0,
  unchecked: 0,
  sessionId: null,
  correct: 0,
  wrong: 0,
  missed: [],
  reading: { passed: false, tries: 0 },
  writing: { passed: false, tries: 0 },
  said: "",
});

export type InterviewEvent =
  /** The officer understood the answer, or not and says the question another way. */
  | { type: "spoke"; clear: boolean; reply: string; unchecked?: boolean }
  | { type: "session"; sessionId: string }
  | { type: "civics"; correct: boolean; missed?: MissedAnswer }
  /** What the server has, after a reload or a lost reply. */
  | { type: "civics-sync"; correct: number; wrong: number; missed: MissedAnswer[] }
  /** There is no question left to ask. */
  | { type: "civics-over" }
  | { type: "sentence"; passed: boolean }
  /** The learner counts one of their own civics answers. */
  | { type: "accept"; questionId: string };

export const TO_CIVICS = "Okay, now we’re going to move to the civics and reading and writing tests.";

const TO_READING = "Now is the reading test.";

export function step(s: InterviewState, e: InterviewEvent): InterviewState {
  switch (e.type) {
    case "spoke": {
      if (s.phase !== "speaking") return s;
      if (!e.clear && s.unclear < REPHRASES) return { ...s, unclear: s.unclear + 1, said: e.reply };
      const next = {
        ...s,
        clear: s.clear + (e.clear ? 1 : 0),
        unchecked: s.unchecked + (e.unchecked ? 1 : 0),
        unclear: 0,
        said: e.clear ? e.reply : "That’s okay. Let’s go on.",
      };
      return s.index + 1 < s.plan.speaking.length
        ? { ...next, index: s.index + 1 }
        : { ...next, phase: "civics", index: 0, said: TO_CIVICS };
    }
    case "session":
      return { ...s, sessionId: e.sessionId };
    case "civics": {
      if (s.phase !== "civics") return s;
      const next = {
        ...s,
        index: s.index + 1,
        correct: s.correct + (e.correct ? 1 : 0),
        wrong: s.wrong + (e.correct ? 0 : 1),
        missed: e.missed ? [...s.missed, e.missed] : s.missed,
        said: e.correct ? "Correct." : "That’s okay.",
      };
      return civicsOver(s.plan.rules, next.correct, next.wrong)
        ? { ...next, phase: "reading", index: 0, said: TO_READING }
        : next;
    }
    case "civics-sync": {
      const { correct, wrong, missed } = e;
      if (s.phase !== "civics" || correct + wrong <= s.correct + s.wrong) return s;
      const next = { ...s, index: correct + wrong, correct, wrong, missed };
      return civicsOver(s.plan.rules, correct, wrong)
        ? { ...next, phase: "reading", index: 0, said: TO_READING }
        : next;
    }
    case "civics-over":
      return s.phase === "civics" ? { ...s, phase: "reading", index: 0, said: TO_READING } : s;
    case "sentence": {
      if (s.phase !== "reading" && s.phase !== "writing") return s;
      const part = s.phase;
      const next = { ...s, [part]: { passed: e.passed, tries: s[part].tries + 1 } };
      if (!e.passed && next[part].tries < s.plan[part].length)
        return { ...next, index: s.index + 1, said: "Okay, let’s try another one." };
      return part === "reading"
        ? { ...next, phase: "writing", index: 0, said: e.passed ? "Good." : "That’s okay." }
        : { ...next, phase: "done", index: 0, said: "" };
    }
    case "accept":
      return s.missed.some((m) => m.questionId === e.questionId)
        ? {
            ...s,
            correct: s.correct + 1,
            wrong: s.wrong - 1,
            missed: s.missed.filter((m) => m.questionId !== e.questionId),
          }
        : s;
  }
}

export const scoresOf = (s: InterviewState): InterviewScores => ({
  speaking: { clear: s.clear, asked: s.plan.speaking.length, unchecked: s.unchecked },
  civics: { correct: s.correct, asked: s.correct + s.wrong, need: s.plan.rules.need },
  reading: s.reading,
  writing: s.writing,
});
