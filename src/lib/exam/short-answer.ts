// Checks a typed or spoken answer against the official list. Pure: no I/O.
//
// The real test is spoken, so the check is forgiving: capitals, punctuation, small words,
// plurals, number words and small typos don't matter, and words in parentheses on the official
// list are optional. Extra words are ignored. It can still miss a good paraphrase; the learner
// can then count the answer as correct (acceptAnswer in session-service).

const SMALL_WORDS = new Set(
  "a an the of to in on at for from by with and or is are was were be been being it its they them their this that these those he she his her him we our you your i my because so as who which what there has have had do does did will day would can could may must not no s"
    .split(" "),
);

const NUMBERS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9,
  tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15,
  sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20,
};

const ROMAN: Record<string, string> = { ii: "2", iii: "3", iv: "4" };

/** Other ways to say an official answer that its own words don't cover. Never shown to anyone. */
const ALSO: Record<string, string[]> = {
  "executive branch": ["executive"],
  "writes laws": ["makes laws", "passes laws"],
  "(because of) the state’s population": ["population"],
  "the great crash (1929)": ["1929"],
  "war in afghanistan": ["afghanistan"],
  "war in iraq": ["iraq"],
  "automobile (cars, internal combustion engine)": ["cars", "internal combustion engine"],
  "(because there were) 13 original colonies": ["13 colonies"],
  "because there were 13 original colonies": ["13 colonies"],
};

/** Names that contain another official answer but mean something else, kept as one word. */
const OTHER_NAMES: [RegExp, string][] = [
  [/\bvice president/g, "vicepresident"],
  [/\bwest virginia\b/g, "westvirginia"],
  [/\b(theodore|teddy|eleanor) roosevelt\b/g, "otherroosevelt"],
];

const NEGATION = /\b(no|not|never|without|cannot|nobody|(ca|wo|do|does|did|is|are|was|were|should)n['’]?t)\b/i;
/** Ways to say a "not" that is in the official answer. */
const NEGATION_MEANT = /\b(stop|prevent|avoid|lack|neither|none|keeps?)/i;
/** "You can practice any religion, or not practice a religion" is not a denial. */
const withoutParens = (text: string) => text.replace(/\([^)]*\)/g, " ");
const withoutOrNot = (text: string) => text.replace(/\bor not\b.*/i, "");

/** Words that only repeat what a number counts: "six" is enough for "six years". */
const UNITS = new Set(["year", "amendment", "age", "older"]);

/** "twenty seven" → 27, "nineteen twenty" → 1920; other words pass through. */
export function joinNumbers(words: string[]): string[] {
  const out: string[] = [];
  let value: number | null = null;
  const flush = () => {
    if (value !== null) out.push(String(value));
    value = null;
  };
  words.forEach((word, i) => {
    const n = NUMBERS[word];
    if (n !== undefined) {
      const fits: boolean = value !== null && (value % 100 === 0 || (value % 10 === 0 && value % 100 >= 20 && n < 10));
      if (value !== null && !fits) {
        // A year said in two halves.
        if (value >= 16 && value <= 20 && n >= 10) value *= 100;
        else flush();
      }
      value = (value ?? 0) + n;
    } else if (word === "hundred" && value !== null && value < 100) {
      value *= 100;
    } else if (word === "and" && value !== null && value % 100 === 0 && NUMBERS[words[i + 1]] !== undefined) {
      // "four hundred and thirty-five" stays one number
    } else {
      flush();
      out.push(word);
    }
  });
  flush();
  return out;
}

/** Drops common endings so "vote", "votes" and "voting" compare equal. */
function stem(word: string): string {
  if (/\d/.test(word) || word.length < 4) return word;
  let w = word;
  if (w.endsWith("ies") && w.length > 4) w = `${w.slice(0, -3)}y`;
  else if (/(ss|us|is)$/.test(w)) return w;
  else if (w.endsWith("s")) w = w.slice(0, -1);
  if (w.endsWith("ing") && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length > 4) w = w.slice(0, -2);
  return w.length > 3 && w.endsWith("e") ? w.slice(0, -1) : w;
}

function words(text: string): string[] {
  const plain = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’‘']/g, "")
    // 1st, 2nd, 14th
    .replace(/(\d)(st|nd|rd|th)\b/g, "$1")
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/\bunited states( of america)?\b/g, "us")
    .replace(/\bu\.?\s?s\.?(\s?a\.?)?(?![a-z])/g, "us ")
    .replace(/\bd\.\s?c\./g, "dc")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\bd c\b/g, "dc")
    .replace(/\bww ?(?=(i|ii|1|2|one|two)\b)/g, "world war ")
    .replace(/\bwar i\b/g, "war 1")
    .replace(/\bno one\b/g, "nobody")
    .trim();
  if (!plain) return [];
  const named = OTHER_NAMES.reduce((text, [name, word]) => text.replace(name, word), plain);
  return joinNumbers(named.split(" "))
    .map((w) => ROMAN[w] ?? w)
    .filter((w) => !SMALL_WORDS.has(w))
    .map(stem);
}

/** Edits needed to turn one word into another, counting no further than `max`. */
export function closeTo(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length] <= max;
}

function sameWord(official: string, given: string): boolean {
  if (official === given) return true;
  if (/\d/.test(official) || /\d/.test(given) || official.length < 5) return false;
  return official[0] === given[0] && closeTo(official, given, official.length < 9 ? 1 : 2);
}

/** Answers with this many key words or more only need most of them. */
const LONG_ANSWER = 4;
const LONG_ANSWER_SHARE = 0.7;

/**
 * What counts of an answer against one official answer. "Not" turns an answer around, so a part
 * with one only counts when the official answer has one too, and then it has to be there.
 */
function comparable(official: string, answer: string): string {
  const said = withoutOrNot(answer);
  if (NEGATION.test(withoutOrNot(withoutParens(official)))) return NEGATION.test(said) || NEGATION_MEANT.test(said) ? answer : "";
  // Also when only the optional part has it: "high taxes (taxation without representation)".
  if (!NEGATION.test(said) || NEGATION.test(withoutOrNot(official))) return answer;
  return said.split(/[,;.]|\band\b|\bbut\b/i).filter((part) => !NEGATION.test(part)).join(" ");
}

function matches(official: string, answer: string): boolean {
  // "Six months" is not six years.
  if (/\(\d+\)/.test(official) && /\b(day|week|month|decade)s?\b/i.test(answer)) return false;
  const given = words(comparable(official, answer));
  if (given.length === 0) return false;
  const required = [...new Set(words(withoutParens(official)))];
  // An answer that is small words only once the parentheses are gone: use all of it.
  let key = required.length > 0 ? required : [...new Set(words(official))];
  if (key.some((k) => /\d/.test(k))) key = key.filter((k) => !UNITS.has(k));
  // "First president" is enough for "First president of the United States".
  if (key.length > 1) key = key.filter((k) => k !== "us");
  if (key.length === 0) return false;
  const found = key.filter((k) => given.some((g) => sameWord(k, g)));
  if (key.length < LONG_ANSWER) return found.length === key.length;
  // Numbers and years always have to be there.
  if (key.some((k) => /\d/.test(k) && !found.includes(k))) return false;
  return found.length >= Math.ceil(key.length * LONG_ANSWER_SHARE);
}

/** How many different official answers the learner gave. */
export function countMatches(accepted: readonly string[], answers: readonly string[]): number {
  return accepted.filter((official) =>
    [official, ...(ALSO[official.toLowerCase()] ?? [])].some((form) => answers.some((a) => matches(form, a))),
  ).length;
}

export const isBlank = (answers: readonly string[]): boolean => answers.every((a) => a.trim() === "");
