import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { CIVICS_2008, CIVICS_2025, questionNumber, questionRange, type CivicsTest, type CivicsVersion } from "./civics";
import { safeParseQuestion } from "./schemas";

// The free page of every official question, for people who search for one. USCIS publishes the
// questions and answers for free, so nothing here is behind full access. The explanations are.

export type QuestionPage = {
  version: CivicsVersion;
  number: number;
  topicId: string;
  stem: string;
  /** Answers the applicant has to give. */
  need: number;
  accepted: string[];
  note: string | null;
  slug: string;
};

const plain = (stem: string) =>
  stem
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/u\.s\./g, "us")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "");

/** "12-what-is-the-rule-of-law", and "2008-12-…" for the older test. */
const slugOf = (version: CivicsVersion, number: number, stem: string) =>
  `${version === "2008" ? "2008-" : ""}${number}-${plain(stem)}`;

const load = unstable_cache(
  async (version: CivicsVersion): Promise<QuestionPage[]> => {
    const test = version === "2008" ? CIVICS_2008 : CIVICS_2025;
    const [first, last] = questionRange(test);
    const { data, error } = await createAdminClient()
      .from("questions")
      .select("*")
      .eq("status", "live")
      .gte("id", first)
      .lte("id", last)
      .order("id");
    // Thrown, so that an empty list is never remembered for an hour.
    if (error) throw new Error(`question pages: ${error.message}`);
    if (data.length === 0) throw new Error(`question pages: no ${version} questions`);
    return data.flatMap((row) => {
      const parsed = safeParseQuestion(row);
      if (!parsed.ok || parsed.question.type !== "short_answer") return [];
      const { stem, category_id, options, answer } = parsed.question;
      const number = questionNumber(row.id);
      return [
        {
          version,
          number,
          topicId: category_id,
          stem,
          need: options.need,
          accepted: answer.accepted,
          note: answer.note ?? null,
          slug: slugOf(version, number, stem),
        },
      ];
    });
  },
  ["question-pages"],
  { revalidate: 3600 },
);

/**
 * Every question of a test in official order. Throws when they can't be loaded: a search engine
 * must get "try again later" then, never "this page doesn't exist".
 */
export async function getQuestionPages(test: CivicsTest): Promise<QuestionPage[]> {
  if (!isAdminConfigured()) throw new Error("question pages: SUPABASE_SERVICE_ROLE_KEY is not set");
  return load(test.version);
}

/** Which question an address means. The words after the number may be wrong or missing. */
export function readSlug(slug: string): { test: CivicsTest; number: number } | null {
  const match = /^(2008-)?(\d{1,3})(?:-|$)/.exec(slug);
  if (!match) return null;
  const test = match[1] ? CIVICS_2008 : CIVICS_2025;
  const number = Number(match[2]);
  return number >= 1 && number <= test.bank ? { test, number } : null;
}
