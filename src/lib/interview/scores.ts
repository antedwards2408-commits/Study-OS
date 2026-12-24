import { z } from "zod";

// Scores of one mock interview. Never what was said about the learner's own application.

const count = z.number().int().min(0).max(40);

export const interviewScoresSchema = z.object({
  /** Questions about the learner, the form and its words that were answered clearly. */
  speaking: z.object({ clear: count, asked: count, unchecked: count.optional() }),
  civics: z.object({ correct: count, asked: count, need: count }),
  reading: z.object({ passed: z.boolean(), tries: count }),
  writing: z.object({ passed: z.boolean(), tries: count }),
});

export type InterviewScores = z.infer<typeof interviewScoresSchema>;

/** In the order of the interview. */
export const PARTS = ["speaking", "reading", "writing", "civics"] as const;
export type InterviewPart = (typeof PARTS)[number];

export const PART_NAMES: Record<InterviewPart, string> = {
  speaking: "Your form",
  reading: "Reading",
  writing: "Writing",
  civics: "Civics",
};

/** Civics questions in a mock interview. The pass mark is the official share: 12 of 20 and 6 of 10. */
export const CIVICS_RULES = { asked: 5, need: 3 } as const;
/** Clear answers needed of the three about the learner, two thirds. USCIS sets no number; this is ours. */
export const SPEAKING_NEEDED = 2;

export function passedParts(s: InterviewScores): Record<InterviewPart, boolean> {
  return {
    speaking: s.speaking.asked > 0 && s.speaking.clear * 3 >= s.speaking.asked * 2,
    civics: s.civics.correct >= s.civics.need,
    reading: s.reading.passed,
    writing: s.writing.passed,
  };
}

export const passedAll = (s: InterviewScores): boolean => Object.values(passedParts(s)).every(Boolean);
