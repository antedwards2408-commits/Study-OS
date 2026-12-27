import type { MetadataRoute } from "next";
import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { QUESTION_PDF } from "@/lib/exam/question-pdf";
import { getQuestionPages } from "@/lib/exam/question-pages";
import { siteUrl } from "@/lib/site";

// Built when it is asked for: the questions aren't there while the site is being built.
export const dynamic = "force-dynamic";

const PAGES = ["", "/try", "/pricing", "/groups", "/civics-questions", "/civics-questions/2008", "/guide", "/contact", "/privacy", "/terms", "/refunds"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const questions = (await Promise.all([CIVICS_2025, CIVICS_2008].map(getQuestionPages))).flat();
  return [
    ...PAGES.map((path) => ({ url: `${base}${path}` })),
    ...Object.values(QUESTION_PDF).map((path) => ({ url: `${base}${path}` })),
    ...questions.map((q) => ({ url: `${base}/civics-questions/${q.slug}` })),
  ];
}
