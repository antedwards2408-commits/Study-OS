import type { CivicsVersion } from "./civics";

/** The official questions to print. Made by scripts/build-question-pdfs.ts; English only. */
export const QUESTION_PDF: Record<CivicsVersion, string> = {
  "2025": "/pdf/us-citizenship-test-2025-128-questions-and-answers.pdf",
  "2008": "/pdf/us-citizenship-test-2008-100-questions-and-answers.pdf",
};
