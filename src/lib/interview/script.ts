// What the officer says in the mock interview. Pure data: safe to import anywhere.
//
// Everything asked here is official. The oath and the questions about the learner are from the USCIS
// "Naturalization Interview and Test" video (transcript in the USCIS teacher guide). The form
// questions are from Form N-400, edition 01/30/26, part 11, with the item number in `source`. Only
// the "Have you ever" that stands above a list of items on the form is put back in front of them.
// The words and their meanings are from the USCIS practice test "Vocabulary for the Naturalization
// Interview: Self-Test 2"; the officer asks "What does ... mean?".

import { CIVICS_2008, CIVICS_2025 } from "@/lib/exam/civics";
import { CIVICS_RULES } from "./scores";

export type SpeakingQuestion = {
  id: string;
  text: string;
  /** Can be answered with yes or no. */
  yesNo: boolean;
  source: string;
  /** Said before the question. */
  intro?: string;
  /** Asks for the meaning of a word: the official one. */
  meaning?: string;
};

const VIDEO = "USCIS interview video";
const form = (item: string) => `Form N-400, part 11, item ${item}`;

export const GREETING = "Hello. I’m Officer Taylor. I’ll be conducting your interview today.";

/** What the officer says between the questions. */
/**
 * Helps speech recognition with names and hard words. It is the same for every question, so it
 * doesn't lean towards the right answer. Groq takes about 220 tokens.
 */
export const HARD_WORDS =
  "A naturalization interview. The applicant gives short, simple answers. Words that may come up: Form N-400, Oath of Allegiance, Selective Service, Speaker of the House, Chief Justice, Electoral College, Supreme Court, amendment, legislative, judicial, veto, suffrage, Emancipation Proclamation, Federalist Papers, Publius, James Madison, Alexander Hamilton, John Jay, Thomas Jefferson, Benjamin Franklin, Susan B. Anthony, Woodrow Wilson, Dwight Eisenhower, Louisiana, Missouri, Mississippi, Cherokee, Navajo, Juneteenth.";

export const PHRASES = {
  thanks: "Okay, thank you.",
  goOn: "That’s okay. Let’s go on.",
  good: "Good. Thank you.",
  correct: "Correct.",
  ofCourse: "Of course.",
  sayAgain: "Let me say that again.",
  different: "That is different from what your form says. Let me ask you again.",
  seated: "Thank you. Please take a seat.",
  reading: "Now the reading test. Please read this sentence out loud.",
  readAnother: "Let’s try another one. Please read this sentence out loud.",
  writing: "Now the writing test. Please write this sentence.",
  writeAnother: "Let’s try another one. Please write this sentence.",
  closing: "That is the end of the interview. Thank you for coming in today.",
} as const;
export const civicsIntro = (asked: number, full: boolean) =>
  `Now I will ask you ${full ? "up to " : ""}${asked} civics questions.`;

export const OATH = "oath";
/** The full interview starts with these, in this order. */
const OPENING: readonly SpeakingQuestion[] = [
  { id: "greeting", text: "How are you doing?", yesNo: false, source: VIDEO },
  {
    id: OATH,
    intro: "Before we begin the interview, I’ll need to place you under oath. Please raise your right hand.",
    text: "Do you swear or affirm that the statements you will give today will be the truth, the whole truth, and nothing but the truth?",
    yesNo: true,
    source: VIDEO,
  },
];

const ABOUT_YOU: readonly SpeakingQuestion[] = [
  { id: "name", text: "What is your name?", yesNo: false, source: VIDEO },
  { id: "other-names", text: "Have you used any other names?", yesNo: true, source: VIDEO },
  { id: "change-name", text: "Do you want to legally change your name?", yesNo: true, source: VIDEO },
  { id: "birth-date", text: "What is your date of birth?", yesNo: false, source: VIDEO },
  { id: "birth-place", text: "Where were you born?", yesNo: false, source: VIDEO },
  { id: "parents", text: "Are either of your parents United States citizens?", yesNo: true, source: VIDEO },
  { id: "marital", text: "Are you currently single, married, divorced, or widowed?", yesNo: false, source: VIDEO },
  { id: "living", text: "Where are you currently living?", yesNo: false, source: VIDEO },
  { id: "working", text: "Where are you working?", yesNo: false, source: VIDEO },
  { id: "last-trip", text: "When was your last trip outside the United States?", yesNo: false, source: VIDEO },
];

/** Only asked when the learner has filled in their own form: single people skip it there. */
const TIMES_MARRIED: SpeakingQuestion = {
  id: "times-married",
  text: "How many times have you been married?",
  yesNo: false,
  source: "Form N-400, part 5, item 3",
};

const FORM: readonly SpeakingQuestion[] = [
  {
    id: "claimed-citizen",
    text: "Have you ever claimed to be a U.S. citizen, in writing or any other way?",
    yesNo: true,
    source: form("1"),
  },
  {
    id: "voted",
    text: "Have you ever registered to vote or voted in any Federal, state, or local election in the United States?",
    yesNo: true,
    source: form("2"),
  },
  {
    id: "taxes",
    text: "Do you currently owe any overdue Federal, state, or local taxes in the United States?",
    yesNo: true,
    source: form("3"),
  },
  {
    id: "party",
    text: "Have you ever been a member of, involved in, or in any way associated with any Communist or totalitarian party anywhere in the world?",
    yesNo: true,
    source: form("5.a"),
  },
  {
    id: "military-unit",
    text: "Have you ever served in, been a member of, assisted, or participated in any military or police unit?",
    yesNo: true,
    source: form("8.a"),
  },
  {
    id: "arrested",
    text: "Have you ever been arrested, cited, detained or confined by any law enforcement officer, military official, or immigration official for any reason, or been charged with a crime or offense?",
    yesNo: true,
    source: form("15.b"),
  },
  {
    id: "two-spouses",
    text: "Have you ever been married to more than one person at the same time?",
    yesNo: true,
    source: form("17.c"),
  },
  {
    id: "gambling",
    text: "Have you ever gambled illegally or received income from illegal gambling?",
    yesNo: true,
    source: form("17.f"),
  },
  {
    id: "false-documents",
    text: "Have you ever given any U.S. Government officials any information or documentation that was false, fraudulent, or misleading?",
    yesNo: true,
    source: form("18"),
  },
  {
    id: "deported",
    text: "Have you ever been removed or deported from the United States?",
    yesNo: true,
    source: form("21"),
  },
  { id: "armed-forces", text: "Have you ever served in the U.S. armed forces?", yesNo: true, source: form("25") },
];

const ALLEGIANCE: readonly SpeakingQuestion[] = [
  {
    id: "constitution",
    text: "Do you support the Constitution and form of Government of the United States?",
    yesNo: true,
    source: form("31"),
  },
  {
    id: "understand-oath",
    text: "Do you understand the full Oath of Allegiance to the United States?",
    yesNo: true,
    source: form("32"),
  },
  {
    id: "take-oath",
    text: "Are you willing to take the full Oath of Allegiance to the United States?",
    yesNo: true,
    source: form("34"),
  },
  {
    id: "bear-arms",
    text: "If the law requires it, are you willing to bear arms on behalf of the United States?",
    yesNo: true,
    source: form("35"),
  },
  {
    id: "civilian-work",
    text: "If the law requires it, are you willing to perform work of national importance under civilian direction?",
    yesNo: true,
    source: form("37"),
  },
];

const WORDS: readonly SpeakingQuestion[] = (
  [
    ["habitually", "often"],
    ["verify", "prove something is true"],
    ["marital status", "married, divorced, single, or widowed"],
    ["swear", "promise"],
    ["registered", "signed up"],
    ["spouse", "husband or wife"],
    ["current home address", "where you live now"],
    ["date of birth", "when you were born"],
    ["advocated", "supported"],
    ["federal", "U.S. government"],
    ["exempt", "to not have to do something"],
    ["prior", "before"],
    ["member", "someone who belongs to a group"],
    ["resident", "someone who lives in a place"],
    ["requested", "asked for"],
    ["disability", "physical or mental impairment"],
    ["dependents", "someone you support financially"],
  ] as const
).map(([word, meaning]) => ({
  id: `word-${word.replaceAll(" ", "-")}`,
  text: `What does “${word}” mean?`,
  yesNo: false,
  source: "USCIS vocabulary self-test 2",
  meaning,
}));

export const SPEAKING_QUESTIONS: readonly SpeakingQuestion[] = [
  ...OPENING,
  ...ABOUT_YOU,
  TIMES_MARRIED,
  ...FORM,
  ...ALLEGIANCE,
  ...WORDS,
];

export type OfficerPart = "beginning" | "about-you" | "your-form" | "words" | "tests" | "between";
/** Everything the officer can say, in the order of an interview, to study beforehand. */
export const OFFICER_LINES: readonly { id: OfficerPart; lines: readonly { text: string; meaning?: string }[] }[] = [
  {
    id: "beginning",
    lines: [{ text: GREETING }, ...OPENING.flatMap((q) => [...(q.intro ? [{ text: q.intro }] : []), { text: q.text }]), { text: PHRASES.seated }],
  },
  { id: "about-you", lines: [...ABOUT_YOU, TIMES_MARRIED] },
  { id: "your-form", lines: [...FORM, ...ALLEGIANCE] },
  { id: "words", lines: WORDS },
  {
    id: "tests",
    lines: [
      ...[PHRASES.reading, PHRASES.readAnother, PHRASES.writing, PHRASES.writeAnother],
      ...[civicsIntro(CIVICS_RULES.asked, false), civicsIntro(CIVICS_2025.asked, true), civicsIntro(CIVICS_2008.asked, true)],
      PHRASES.closing,
    ].map((text) => ({ text })),
  },
  {
    id: "between",
    lines: [PHRASES.thanks, PHRASES.good, PHRASES.correct, PHRASES.goOn, PHRASES.ofCourse, PHRASES.sayAgain, PHRASES.different].map((text) => ({ text })),
  },
];

const BY_ID = new Map(SPEAKING_QUESTIONS.map((q) => [q.id, q]));
export const speakingQuestion = (id: string): SpeakingQuestion | undefined => BY_ID.get(id);

/** `count` items of a list, picked at random, in their own order. */
export function pick<T>(items: readonly T[], count: number, random: () => number = Math.random): T[] {
  const order = items.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order
    .slice(0, count)
    .sort((a, b) => a - b)
    .map((i) => items[i]);
}

/** The three questions of a short interview: about the learner, from their form, and a word from it. */
export const speakingPlan = (random?: () => number): SpeakingQuestion[] => [
  ...pick(ABOUT_YOU, 1, random),
  ...pick([...FORM, ...ALLEGIANCE], 1, random),
  ...pick(WORDS, 1, random),
];

/** The full interview: the oath, the name, then more of everything. */
export const fullSpeakingPlan = (random?: () => number): SpeakingQuestion[] => [
  ...OPENING,
  ABOUT_YOU[0],
  ...pick(ABOUT_YOU.slice(1), 4, random),
  ...pick(FORM, 4, random),
  ...pick(ALLEGIANCE, 2, random),
  ...pick(WORDS, 2, random),
];

/** Like `pick`, but first the ones the learner's own form has an answer to. */
function pickOwn(
  items: readonly SpeakingQuestion[],
  count: number,
  has: (id: string) => boolean,
  random?: () => number,
): SpeakingQuestion[] {
  const own = pick(items.filter((q) => has(q.id)), count, random);
  const others = pick(items.filter((q) => !has(q.id)), count - own.length, random);
  return items.filter((q) => own.includes(q) || others.includes(q));
}

/** An interview about the learner's own form: more questions about them, and the ones it can check. */
export function ownSpeakingPlan(full: boolean, has: (id: string) => boolean, random?: () => number): SpeakingQuestion[] {
  const about = has(TIMES_MARRIED.id) ? [...ABOUT_YOU, TIMES_MARRIED] : ABOUT_YOU;
  return full
    ? [
        ...OPENING,
        ABOUT_YOU[0],
        ...pickOwn(about.slice(1), 7, has, random),
        ...pickOwn(FORM, 5, has, random),
        ...pick(ALLEGIANCE, 2, random),
        ...pick(WORDS, 2, random),
      ]
    : [...pickOwn(about, 3, has, random), ...pickOwn(FORM, 2, has, random), ...pick(WORDS, 1, random)];
}

/** Questions of the form that people can fill in before the interview. */
export const OWN_FORM: { about: readonly SpeakingQuestion[]; ever: readonly SpeakingQuestion[] } = {
  about: [...ABOUT_YOU, TIMES_MARRIED],
  ever: FORM,
};

/** The free interview: the same for everybody, so every line of it is recorded once. */
export const FREE_SPEAKING: readonly string[] = [OATH, "other-names", "working", "voted", "word-spouse"];

/** Doesn't want to swear or affirm, and says nothing else. "I don't understand" is not a no. */
export const refuses = (answer: string): boolean =>
  /[a-z]/i.test(answer) &&
  /^\W*(no|nope|never)?\W*(i (do not|don['’]?t|will not|won['’]?t|can['’]?t|cannot|refuse)( want)?( to)?( (swear|affirm|promise|take|do)( (it|that|this|the oath|an oath))?)?)?\W*(sir|ma['’]?am|officer|sorry|thank you)?\W*$/i.test(
    answer,
  );

/**
 * The learner asks to hear it again: an officer has to repeat, and it costs nothing. Only clear
 * requests; "something you repeat many times" is an answer.
 */
export const asksToRepeat = (answer: string): boolean =>
  /\b((can|could|would|will) you (please )?(repeat|say)|(say|repeat) (that|it|this|the question)( one more time| again|,? please)|again,? please|speak (more )?(slower|slowly))\b/i.test(
    answer,
  ) ||
  /^\W*(sorry\W+|please\W+)?(repeat( (that|it|the question))?|sorry|pardon( me)?|excuse me|what|huh|again|one more time|(more )?(slower|slowly))(\W+please)?\W*$/i.test(
    answer,
  );

/** The learner says they don't understand: the officer has to say it another way. */
export const asksForHelp = (answer: string): boolean =>
  /\b(what (does|do|is|are)\b.*\b(mean|that|this)|(don['’]?t|do not|didn['’]?t|did not|no|not|can['’]?t|cannot) (really )?(understand|know (what|this|that)|entiendo|comprendo)|not (clear|sure what)|(please|can you|could you) explain|have a question)\b/i.test(
    answer,
  );

const POLITE = /\b(thank you|sir|ma['’]?am|officer|please)\b/gi;
const YES_NO =
  /^(yes|no|yeah|yep|nope|never|not ever|correct|of course)?\W*(i (do|am|have|did|will|swear|affirm|understand|do not|don['’]?t|am not|have not|haven['’]?t|have never|did not|didn['’]?t)|never|not ever|they are( not)?)?\W*$/i;

/** Nothing but a yes or no, so there is nothing to check. Anything more goes to the AI. */
export const isPlainYesNo = (answer: string): boolean => {
  const said = answer.replace(POLITE, " ").replace(/^\W+/, "");
  return /[a-z]/i.test(said) && YES_NO.test(said);
};

/** Which of the two a plain yes or no is. */
export const saysNo = (answer: string): boolean => /\b(no|nope|not|never|(do|have|did)n['’]?t)\b/i.test(answer);

const plainWords = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[’']/g, "")
    .match(/[a-z0-9]+/g) ?? [];

/** What is left of an answer when the learner said the question first. Some questions contain an answer. */
export function withoutQuestion(question: string, answer: string): string {
  const asked = new Set(plainWords(question));
  const said = new Set(plainWords(answer));
  const share = [...asked].filter((w) => said.has(w)).length / asked.size;
  return share < 0.7
    ? answer
    : plainWords(answer)
        .filter((w) => !asked.has(w))
        .join(" ");
}

/** The learner gives up on a question. */
export const givesUp = (answer: string): boolean =>
  /^\W*(sorry\W+)?(i('m| am) not sure|i (do not|don['’]?t) (know|remember)( (it|the answer|that))?|no idea|pass|skip)\W*(sorry)?\W*$/i.test(
    answer,
  );
