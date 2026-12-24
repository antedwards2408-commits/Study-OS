import type { DeliverableQuestion } from "@/types/exam";
import { CIVICS_2025, questionId } from "./civics";

// The free taste on the public site: five official questions from the 2025 list, no account.
// One each from five topics, and none with an answer that changes with who is in office.

export const TEASER_TEST = CIVICS_2025;
/** Official question numbers, in the order they are asked. */
export const TEASER_NUMBERS = [122, 7, 78, 24, 109];
export const TEASER_IDS = TEASER_NUMBERS.map((n) => questionId(TEASER_TEST.version, n));

export type TeaserQuestion = {
  id: string;
  question: Extract<DeliverableQuestion, { type: "short_answer" }>;
  accepted: string[];
  note?: string;
  explanation: string;
};
