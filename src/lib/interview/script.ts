// What the officer says in the mock interview. Pure data: safe to import anywhere.
//
// Everything asked here is official. The greeting, the oath and the first questions are from the
// USCIS "Naturalization Interview and Test" video (transcript in the USCIS teacher guide). The
// others are from Form N-400, edition 01/30/26, part 11, with the item number in `source`. Only
// the "Have you ever" that stands above a list of items on the form is put back in front of them.

export type SpeakingQuestion = {
  id: string;
  text: string;
  /** Can be answered with yes or no. */
  yesNo: boolean;
  source: string;
};

const VIDEO = "USCIS interview video";
const form = (item: string) => `Form N-400, part 11, item ${item}`;

export const GREETING = "I’m Officer Taylor. I’ll be conducting your interview today.";
export const OATH_INTRO =
  "Before we begin the interview, I’ll need to place you under oath. Please raise your right hand.";

/** Asked in every interview, in this order. */
const OPENING: readonly SpeakingQuestion[] = [
  { id: "greeting", text: "How are you doing?", yesNo: false, source: VIDEO },
  {
    id: "oath",
    text: "Do you swear or affirm that the statements you will give today will be the truth, the whole truth, and nothing but the truth?",
    yesNo: true,
    source: VIDEO,
  },
  { id: "name", text: "What is your name?", yesNo: false, source: VIDEO },
];

/** Some of these are asked, in this order. */
const ABOUT_YOU: readonly SpeakingQuestion[] = [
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

export const SPEAKING_QUESTIONS: readonly SpeakingQuestion[] = [...OPENING, ...ABOUT_YOU, ...FORM, ...ALLEGIANCE];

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

/** Questions of one interview about the learner and their form. */
export function speakingPlan(random?: () => number): SpeakingQuestion[] {
  return [...OPENING, ...pick(ABOUT_YOU, 4, random), ...pick(FORM, 4, random), ...pick(ALLEGIANCE, 2, random)];
}

/** How many questions speakingPlan() asks. */
export const SPEAKING_ASKED = OPENING.length + 4 + 4 + 2;

/** The learner asks to hear it again: an officer has to repeat, and it costs nothing. */
export const asksToRepeat = (answer: string): boolean =>
  /\b(repeat|say (that|it) again|one more time|again,? please|pardon|slower|slowly)\b/i.test(answer) ||
  /^\s*(sorry|excuse me|what|huh)\s*\?*\s*$/i.test(answer);

/** The learner says they don't understand: the officer has to say it another way. */
export const asksForHelp = (answer: string): boolean =>
  /\b(what (does|do|is|are)\b.*\b(mean|that|this)|(don['’]?t|do not|didn['’]?t|did not|no|not|can['’]?t|cannot) (really )?(understand|know (what|this|that)|entiendo|comprendo)|not (clear|sure what)|(please|can you|could you) explain|have a question)\b/i.test(
    answer,
  );

const YES_NO =
  /^(yes|no|yeah|yep|nope|never|not ever|correct|of course)?[,. ]*(i (do|am|have|did|will|swear|affirm|understand|do not|don['’]?t|am not|have not|haven['’]?t|have never|did not|didn['’]?t)|never|not ever|they are( not)?)?[,. ]*(so)?[,. ]*(thank you|sir|ma['’]?am|officer|please)?[,. !]*$/i;

/** Nothing but a yes or no, so there is nothing to check. Anything more goes to the AI. */
export const isPlainYesNo = (answer: string): boolean => /[a-z]/i.test(answer) && YES_NO.test(answer.trim());

/** Clear answers needed to call the speaking part passed. USCIS sets no number; this is ours. */
export const SPEAKING_NEEDED = 0.75;
