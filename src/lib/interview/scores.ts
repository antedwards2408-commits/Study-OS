import { z } from "zod";
import { SPEAKING_NEEDED } from "./script";

// Scores of one mock interview. Never what was said about the learner's own application.

const count = z.number().int().min(0).max(40);

export const interviewScoresSchema = z.object({
  /** Questions about the learner and the form that were answered clearly. */
  speaking: z.object({ clear: count, asked: count, unchecked: count.optional() }),
  civics: z.object({ correct: count, asked: count, need: count }),
  /** Which try worked, 0 when none of them did. */
  reading: z.object({ passed: z.boolean(), tries: count }),
  writing: z.object({ passed: z.boolean(), tries: count }),
});

export type InterviewScores = z.infer<typeof interviewScoresSchema>;

export const PARTS = ["speaking", "civics", "reading", "writing"] as const;
export type InterviewPart = (typeof PARTS)[number];

export const PART_NAMES: Record<InterviewPart, string> = {
  speaking: "Speaking",
  civics: "Civics",
  reading: "Reading",
  writing: "Writing",
};

export function passedParts(s: InterviewScores): Record<InterviewPart, boolean> {
  return {
    speaking: s.speaking.asked > 0 && s.speaking.clear / s.speaking.asked >= SPEAKING_NEEDED,
    civics: s.civics.correct >= s.civics.need,
    reading: s.reading.passed,
    writing: s.writing.passed,
  };
}

export const passedAll = (s: InterviewScores): boolean => Object.values(passedParts(s)).every(Boolean);

/** Right answers a test needs, as a share of the questions it asks (12 of 20, 6 of 10). */
const NEEDED_SHARE = 0.6;

/** Answers counted afterwards can undo the fail that ended the civics part, without making it a pass. */
export const civicsOpen = ({ correct, asked, need }: InterviewScores["civics"]): boolean =>
  correct < need && asked - correct <= Math.round(need / NEEDED_SHARE) - need;

/** An officer stops as soon as the result can't change any more. */
export const civicsOver = (rules: { asked: number; need: number }, correct: number, wrong: number): boolean =>
  correct >= rules.need || wrong > rules.asked - rules.need || correct + wrong >= rules.asked;
