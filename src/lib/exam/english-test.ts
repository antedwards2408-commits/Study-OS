import { closeTo, joinNumbers } from "./short-answer";

// The English part of the naturalization test: read one of three sentences aloud, write one of
// three dictated sentences. Pure: safe to import anywhere.
//
// USCIS publishes the vocabulary and the marking rules, not the sentences it uses. The practice
// sentences are official text all the same: the ones to read are questions from the civics
// lists (the real ones are questions too), the ones to write come from the USCIS civics
// textbook (M-1175 and the 2025 study guide) and the USCIS interview video.

/** Tries on the real test. One right is enough. */
export const TRIES = 3;
/** Sentences of each kind on the free plan. */
export const FREE_SENTENCES = 3;

export const READING: readonly string[] = [
  "Who was the first President?",
  "What is the capital of the United States?",
  "How many U.S. senators are there?",
  "Why does the flag have 50 stars?",
  "When do we celebrate Independence Day?",
  "Who elects U.S. senators?",
  "How many senators does each state have?",
  "What is Memorial Day?",
  "What is Independence Day?",
  "What is Veterans Day?",
  "Who is the “Father of Our Country”?",
  "In what month do we vote for President?",
  "What does the Bill of Rights protect?",
  "How can people become United States citizens?",
  "What is the name of the President of the United States now?",
  "Why does the flag have 13 stripes?",
  "Where is the Statue of Liberty?",
  "Who makes federal laws?",
  "What is the capital of your state?",
  "Who lived in America before the Europeans arrived?",
  "How old do citizens have to be to vote for President?",
  "We elect a President for how many years?",
  "What is the name of the national anthem?",
  "Who wrote the Declaration of Independence?",
];

export const WRITING: readonly string[] = [
  "Washington was the first President of the United States.",
  "There are 50 stars on the flag.",
  "The colors of the flag are red, white, and blue.",
  "The flag has 13 red and white stripes.",
  "Each of the 50 states has a governor.",
  "President Lincoln was born on February 12.",
  "President Washington was born on February 22.",
  "He led the United States during the Civil War.",
  "Senators represent all the people of a state.",
  "There is one star for each state.",
  "Abraham Lincoln was the 16th President of the United States.",
  "Each state in the United States also has a state capital.",
  "The Liberty Bell is in Philadelphia.",
  "This is why the American flag has 50 stars.",
  "Every year we celebrate Independence Day on July 4.",
  "Today, Memorial Day is a national holiday.",
  "It is a symbol of freedom and democracy.",
  "Thomas Jefferson was the third President of the United States.",
];

export type WordGroup = { name: string; words: readonly string[] };

const HOLIDAYS = [
  "Presidents’ Day",
  "Memorial Day",
  "Flag Day",
  "Independence Day",
  "Labor Day",
  "Columbus Day",
  "Thanksgiving",
];

/** The official reading vocabulary list (USCIS, rev. 08/08). */
export const READING_WORDS: readonly WordGroup[] = [
  { name: "People", words: ["Abraham Lincoln", "George Washington"] },
  {
    name: "Civics",
    words: [
      "American flag",
      "Bill of Rights",
      "capital",
      "citizen",
      "city",
      "Congress",
      "country",
      "Father of Our Country",
      "government",
      "President",
      "right",
      "Senators",
      "state/states",
      "White House",
    ],
  },
  { name: "Places", words: ["America", "United States", "U.S."] },
  { name: "Holidays", words: HOLIDAYS },
  { name: "Question words", words: ["How", "What", "When", "Where", "Who", "Why"] },
  {
    name: "Verbs",
    words: [
      "can",
      "come",
      "do/does",
      "elects",
      "have/has",
      "is/are/was/be",
      "lives/lived",
      "meet",
      "name",
      "pay",
      "vote",
      "want",
    ],
  },
  { name: "Small words", words: ["a", "for", "here", "in", "of", "on", "the", "to", "we"] },
  {
    name: "Other words",
    words: ["colors", "dollar bill", "first", "largest", "many", "most", "north", "one", "people", "second", "south"],
  },
];

/** The official writing vocabulary list (USCIS, rev. 08/08). */
export const WRITING_WORDS: readonly WordGroup[] = [
  { name: "People", words: ["Adams", "Lincoln", "Washington"] },
  {
    name: "Civics",
    words: [
      "American Indians",
      "capital",
      "citizens",
      "Civil War",
      "Congress",
      "Father of Our Country",
      "flag",
      "free",
      "freedom of speech",
      "President",
      "right",
      "Senators",
      "state/states",
      "White House",
    ],
  },
  {
    name: "Places",
    words: [
      "Alaska",
      "California",
      "Canada",
      "Delaware",
      "Mexico",
      "New York City",
      "United States",
      "Washington",
      "Washington, D.C.",
    ],
  },
  { name: "Months", words: ["February", "May", "June", "July", "September", "October", "November"] },
  { name: "Holidays", words: HOLIDAYS },
  {
    name: "Verbs",
    words: ["can", "come", "elect", "have/has", "is/was/be", "lives/lived", "meets", "pay", "vote", "want"],
  },
  { name: "Small words", words: ["and", "during", "for", "here", "in", "of", "on", "the", "to", "we"] },
  {
    name: "Other words",
    words: [
      "blue",
      "dollar bill",
      "fifty/50",
      "first",
      "largest",
      "most",
      "north",
      "one",
      "one hundred/100",
      "people",
      "red",
      "second",
      "south",
      "taxes",
      "white",
    ],
  },
];

/** Words an officer lets you leave out, because the meaning stays. */
const SHORT_WORDS = new Set(
  "a an the of to in on at for and is are was were be do does did has have it there this".split(" "),
);

function tokens(text: string): string[] {
  const plain = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f’‘'“”"]/g, "")
    .toLowerCase()
    .replace(/(\d)(st|nd|rd|th)\b/g, "$1")
    .replace(/\bu\.\s?s\.?(?![a-z])/g, "us")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return plain ? joinNumbers(plain.split(" ")) : [];
}

const contentWords = (text: string) => tokens(text).filter((w) => !SHORT_WORDS.has(w));

/** How the numbers of the practice sentences are spelled, to forgive mistakes in those too. */
const SPELLED = [
  "one",
  "two",
  "first",
  "second",
  "third",
  "twelve",
  "twelfth",
  "thirteen",
  "sixteenth",
  "twenty",
  "fifty",
];

/** Letters that may be wrong while the word is still clear. */
const slack = (word: string) => (/\d/.test(word) || word.length < 3 ? 0 : word.length < 8 ? 1 : 2);

/** Two letters in the wrong order are one mistake: "frist". */
const swapped = (a: string, b: string) => {
  const i = [...a].findIndex((c, k) => c !== b[k]);
  return a.length === b.length && i >= 0 && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
};
const nearly = (word: string, given: string) =>
  closeTo(word, given, slack(word)) || (slack(word) > 0 && swapped(word, given));

/** Turns "frist" into "first" before numbers are read, unless it is a word of the sentence itself. */
function fixNumbers(sentence: string, written: string): string {
  const own = new Set(sentence.toLowerCase().match(/[a-z]+/g));
  const wanted = SPELLED.filter((w) => own.has(w) || tokens(sentence).includes(tokens(w)[0]));
  return written.replace(/[a-z]{4,}/gi, (word) => {
    const w = word.toLowerCase();
    if (own.has(w) || /^\d/.test(tokens(w)[0] ?? "")) return word;
    return wanted.find((n) => n.length > 3 && nearly(n, w)) ?? word;
  });
}

export type SentenceCheck = {
  passed: boolean;
  /** Words with a meaning that were not there, as in the sentence. */
  missing: string[];
};

/** Looks for the words in order, so a different sentence with the same words doesn't pass. */
function check(
  sentence: string,
  wanted: string[],
  given: string[],
  same: (word: string, given: string) => boolean,
): SentenceCheck {
  const missing: string[] = [];
  let from = 0;
  for (const word of wanted) {
    const at = given.findIndex((g, i) => i >= from && same(word, g));
    if (at === -1) missing.push(word);
    else from = at + 1;
  }
  // Shown as written in the sentence: "first", not "1".
  const words = sentence.split(/\s+/).map((w) => w.replace(/^[“"]|[”",?]+$|(?<!\.\w)\.$/g, ""));
  return {
    passed: missing.length === 0,
    missing: missing.map((m) => words.find((w) => tokens(w)[0] === m) ?? (m === "us" ? "United States" : m)),
  };
}

/** "All content words, short words may be left out" (USCIS Policy Manual, volume 12, part E). */
export function checkReading(sentence: string, heard: string): SentenceCheck {
  // Said out loud, "U.S." and "United States" are the same to us, and so are "who's" and "who is".
  const said = (text: string) =>
    contentWords(
      text
        .replace(/united states( of america)?/gi, "U.S.")
        .replace(/\b(who|what|where|when|why|how)['’]s\b/gi, "$1 is"),
    );
  return check(sentence, said(sentence), said(heard), (w, g) => (w.length < 4 ? w === g : nearly(w, g)));
}

/**
 * Spelling, capitals and punctuation don't matter while the sentence is clear. Numbers can be
 * digits or words. Abbreviations are not allowed.
 */
export function checkWriting(sentence: string, written: string): SentenceCheck {
  return check(sentence, contentWords(sentence), contentWords(fixNumbers(sentence, written)), nearly);
}
