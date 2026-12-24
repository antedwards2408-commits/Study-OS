// The two versions of the US civics test. Pure data and lookups: safe to import anywhere.
//
// Question numbers, sections and the 65/20 lists are the ones USCIS publishes. Questions are
// seeded with ids that contain their official number (see questionId), so everything here can
// be worked out from the id. Exams and categories are seeded by supabase/migrations/0008.

export type CivicsVersion = "2025" | "2008";

/** Rules of one oral test. */
export type TestRules = {
  /** Questions asked. */
  asked: number;
  /** Correct answers needed to pass. */
  need: number;
  /** Questions the officer can choose from. */
  bank: number;
};

export type CivicsTopic = {
  id: string;
  slug: string;
  name: string;
  /** Official section the topic belongs to. */
  domain: string;
  /** Share of the questions in the official list. */
  weight: number;
  /** Questions in the official list. */
  size: number;
};

export type CivicsTest = TestRules & {
  version: CivicsVersion;
  examId: string;
  name: string;
  /** Who takes this version. */
  filed: string;
  topics: readonly CivicsTopic[];
  /** Official numbers on the 65/20 list. */
  senior: readonly number[];
  /** Official numbers whose answer depends on where the learner lives. */
  local: readonly number[];
};

/** Both versions ask 10 of 20 marked questions of people who qualify for the 65/20 rule. */
export const SENIOR_RULES: TestRules = { asked: 10, need: 6, bank: 20 };

type TopicRange = [slug: string, name: string, domain: string, first: number, last: number];

function topics(idBase: number, bank: number, ranges: TopicRange[]): CivicsTopic[] {
  return ranges.map(([slug, name, domain, first, last], i) => ({
    id: `c0000000-0000-4000-8000-${String(idBase + i + 1).padStart(12, "0")}`,
    slug,
    name,
    domain,
    size: last - first + 1,
    weight: (last - first + 1) / bank,
  }));
}

const GOVERNMENT = "American Government";
const HISTORY = "American History";

export const CIVICS_2025: CivicsTest = {
  version: "2025",
  examId: "a0000000-0000-4000-8000-000000000002",
  name: "2025 civics test",
  filed: "Form N-400 filed on or after October 20, 2025",
  asked: 20,
  need: 12,
  bank: 128,
  topics: topics(100, 128, [
    ["principles", "Principles of American Government", GOVERNMENT, 1, 15],
    ["system", "System of Government", GOVERNMENT, 16, 62],
    ["rights", "Rights and Responsibilities", GOVERNMENT, 63, 72],
    ["colonial", "Colonial Period and Independence", HISTORY, 73, 89],
    ["1800s", "1800s", HISTORY, 90, 99],
    ["recent", "Recent American History", HISTORY, 100, 118],
    ["symbols", "Symbols", "Symbols and Holidays", 119, 124],
    ["holidays", "Holidays", "Symbols and Holidays", 125, 128],
  ]),
  senior: [2, 7, 12, 20, 30, 36, 38, 39, 44, 52, 61, 66, 74, 78, 86, 94, 113, 115, 121, 126],
  local: [23, 29, 61, 62],
};

export const CIVICS_2008: CivicsTest = {
  version: "2008",
  examId: "a0000000-0000-4000-8000-000000000003",
  name: "2008 civics test",
  filed: "Form N-400 filed before October 20, 2025",
  asked: 10,
  need: 6,
  bank: 100,
  topics: topics(200, 100, [
    ["principles", "Principles of American Democracy", GOVERNMENT, 1, 12],
    ["system", "System of Government", GOVERNMENT, 13, 47],
    ["rights", "Rights and Responsibilities", GOVERNMENT, 48, 57],
    ["colonial", "Colonial Period and Independence", HISTORY, 58, 70],
    ["1800s", "1800s", HISTORY, 71, 77],
    ["recent", "Recent American History", HISTORY, 78, 87],
    ["geography", "Geography", "Integrated Civics", 88, 95],
    ["symbols", "Symbols", "Integrated Civics", 96, 98],
    ["holidays", "Holidays", "Integrated Civics", 99, 100],
  ]),
  senior: [6, 11, 13, 17, 20, 27, 28, 44, 45, 49, 54, 56, 70, 75, 78, 85, 94, 95, 97, 99],
  local: [20, 23, 43, 44],
};

const TESTS: readonly CivicsTest[] = [CIVICS_2025, CIVICS_2008];

export const testByVersion = (version: CivicsVersion): CivicsTest =>
  version === "2008" ? CIVICS_2008 : CIVICS_2025;

/** The civics test stored under an exam id, or null for any other exam. */
export const testByExamId = (examId: string | null | undefined): CivicsTest | null =>
  TESTS.find((t) => t.examId === examId) ?? null;

const TOPIC_BY_ID = new Map(TESTS.flatMap((t) => t.topics.map((topic) => [topic.id, topic] as const)));

export const topicById = (id: string): CivicsTopic | undefined => TOPIC_BY_ID.get(id);

/** Id of an official question, e.g. number 12 of the 2025 list. */
export const questionId = (version: CivicsVersion, number: number): string =>
  `e${version}000-0000-4000-8000-${String(number).padStart(12, "0")}`;

/** Official number inside a question id. */
export const questionNumber = (id: string): number => Number(id.slice(-12));

/** First and last question id of a version, for database range filters. */
export const questionRange = (test: CivicsTest): [first: string, last: string] => [
  questionId(test.version, 1),
  questionId(test.version, test.bank),
];

export const topicWeights = (test: CivicsTest): Record<string, number> =>
  Object.fromEntries(test.topics.map((t) => [t.id, t.weight]));
