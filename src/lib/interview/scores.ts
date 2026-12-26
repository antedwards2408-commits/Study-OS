import { z } from "zod";
import { makeT, type T } from "../i18n/translate";

const ENGLISH = makeT("en", null);

// Scores of one mock interview. Never what was said about the learner's own application.

const count = z.number().int().min(0).max(40);

export const interviewScoresSchema = z.object({
  /** The long interview, as long as the real one. */
  full: z.boolean().optional(),
  /** The one free interview of an account. */
  free: z.boolean().optional(),
  /** Questions about the learner, the form and its words that were answered clearly. */
  speaking: z.object({
    clear: count,
    asked: count,
    unchecked: count.optional(),
    /** Full interview: swore or affirmed. Without it no officer goes on. */
    oath: z.boolean().optional(),
  }),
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

/** Civics questions in a short mock interview; the full one has the official rules. The pass mark is the official share: 12 of 20 and 6 of 10. */
export const CIVICS_RULES = { asked: 5, need: 3 } as const;
/** Clear answers needed about the learner: two thirds. USCIS sets no number; this is ours. */
export const speakingNeeded = (asked: number): number => Math.ceil((asked * 2) / 3);

export function passedParts(s: InterviewScores): Record<InterviewPart, boolean> {
  return {
    speaking: s.speaking.oath !== false && s.speaking.asked > 0 && s.speaking.clear >= speakingNeeded(s.speaking.asked),
    civics: s.civics.correct >= s.civics.need,
    reading: s.reading.passed,
    writing: s.writing.passed,
  };
}

export const passedAll = (s: InterviewScores): boolean => Object.values(passedParts(s)).every(Boolean);

/** How one part went, in a few words. */
export function partResult(part: InterviewPart, s: InterviewScores, t: T): string {
  switch (part) {
    case "speaking":
      return t("{correct} of {total}", { correct: s.speaking.clear, total: s.speaking.asked });
    case "civics":
      return t("{correct} of {total}", { correct: s.civics.correct, total: s.civics.asked });
    default:
      return s[part].passed ? t("passed") : t("not yet");
  }
}

/** The result of a part as a share, to compare interviews of different length. */
function share(part: InterviewPart, s: InterviewScores): number {
  switch (part) {
    case "speaking":
      return s.speaking.clear / Math.max(1, s.speaking.asked);
    case "civics":
      return s.civics.correct / Math.max(1, s.civics.asked);
    default:
      return s[part].passed ? 1 : 0;
  }
}

export type PartChange = { part: InterviewPart; from: string; to: string; trend: "up" | "down" | "same" };

/** The best news in one sentence, civics first. Null when nothing went up. */
export function goodNews(list: readonly PartChange[], t: T = ENGLISH): string | null {
  const up = [...list].reverse().find((c) => c.trend === "up");
  if (!up) return null;
  const name = up.part === "speaking" ? t("answers about your form") : t(PART_NAMES[up.part]).toLowerCase();
  return up.to === t("passed")
    ? t("You passed {name} this time.", { name })
    : t("Your {name} went from {from} to {to}.", { name, from: up.from, to: up.to });
}

/** What changed in each part between two interviews. */
export const changes = (from: InterviewScores, to: InterviewScores, t: T = ENGLISH): PartChange[] =>
  PARTS.map((part) => {
    // Civics stops as soon as it is passed: 5 of 5, then 12 of 14, is not worse.
    const bothPassed = passedParts(from)[part] && passedParts(to)[part];
    const otherLength = part === "civics" && from.civics.asked !== to.civics.asked;
    const difference = bothPassed && otherLength ? 0 : share(part, to) - share(part, from);
    return {
      part,
      from: partResult(part, from, t),
      to: partResult(part, to, t),
      trend: Math.abs(difference) < 0.001 ? "same" : difference > 0 ? "up" : "down",
    };
  });
