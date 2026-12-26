// Finds the passages of the official USCIS texts that fit a question. The texts are in library.json,
// word for word, made by scripts/build-uscis-library.py. Pure: scripts/tutor-selftest.ts runs it.

export interface Library {
  /** The day the pages were read. */
  read: string;
  sources: { name: string; url: string }[];
  passages: { s: number; h: string; t: string }[];
}

export interface Passage {
  source: { name: string; url: string };
  heading: string;
  text: string;
}

const COMMON = new Set(
  "a an the of to in on at for and or is are was were be been being do does did has have had it its this that these those what who whom whose which when where why how many much can could would should will may might must i im ive you we they he she me my your our their them about with from by as if not no yes tell explain mean means please help so than then there here any some also just get got need want know like uscis form application apply applying applicant applicants naturalization n400 question questions answer answers say said thing things happen happens ok still ever before after while during really actually someone anything something".split(
    " ",
  ),
);

/** What people say, and the words USCIS uses for it. */
const SAME: readonly (readonly [RegExp, string])[] = [
  [/\bgreen ?cards?\b/, "permanent resident card lpr"],
  [/\b(dui|dwi|drunk|drinking|alcohol)\b/, "driving under influence alcohol drunkard"],
  [/\b(traffic|speeding|parking) (ticket|fine|citation)s?\b|\btickets?\b/, "traffic incidents citation fine"],
  [/\b(weed|marijuana|cannabis|drugs?)\b/, "marijuana controlled substance drugs"],
  [/\b(jail|prison|locked up)\b/, "incarceration confined jail prison sentence"],
  [/\b(arrest(ed)?|police|crimes?|criminal|felony|misdemeanor|record)\b/, "arrested crime offense conviction moral character"],
  [/\bexpunged?\b|\bsealed\b/, "expunged sealed vacated conviction"],
  [/\b(travel(l?ed|l?ing)?|trips?|vacation|abroad|overseas|visit(ed|ing)?|out of the country|outside the (us|usa|country|united states))\b/, "absence absent outside united states trips continuous residence"],
  [/\b(tax|taxes|irs)\b/, "tax taxes irs return owe"],
  [/\b(husband|wife|spouse|married|marriage|marry)\b/, "spouse marriage marital union"],
  [/\b(divorced?|divorcing|separated|split up)\b/, "divorce legal separation marital union spouse termination"],
  [/\b(kids?|sons?|daughters?|children)\b/, "child children"],
  [/\bchild support\b/, "child support dependents"],
  [/\b(draft|selective service)\b/, "selective service register"],
  [/\b(cost|price|pay|money|fees?|expensive|cheap(er)?|afford)\b/, "filing fee reduction waiver"],
  [/\b(bring|documents?|papers?|paperwork)\b/, "documents evidence provide bring original"],
  [/\b(lawyers?|attorney)\b/, "attorney representative legal"],
  [/\b(interpreter|translator|my language|own language|native language)\b/, "interpreter native language exemption"],
  [/\b(fail(ed|s)?|retake|retry|second chance|re-?test)\b/, "fail reexamination second test opportunities"],
  [/\b(moved?|moving|new address|change (my |of )?address)\b/, "address change moved residence"],
  [/\b(change|new|different) (my )?(last |first )?name\b|\bname change\b/, "name change legal court"],
  [/\b(disab(led|ility)|sick|illness|dementia|memory|wheelchair|deaf|blind)\b/, "disability medical exception n-648 accommodation impairment"],
  [/\b(old|elderly|age|aged|years old|senior|(am|is|are|turn(ed)?|i'm|he's|she's) (5|6|7|8)\d)\b/, "age 50 55 65 older exception permanent resident years"],
  [/\b(miss(ed)?|reschedule|postpone|cancel|can ?not go|can'?t go)\b/, "fail appear reschedule interview notice"],
  [/\b(oath|ceremony|swear)\b/, "oath allegiance ceremony"],
  [/\b(pray|religio(n|us)|jehovah'?s?|bible|weapons?|bear arms)\b/, "religious training belief modification oath bear arms"],
  [/\b(vot(e|ed|ing)|elections?)\b/, "vote voted registered election false claim citizenship"],
  [/\b(lie|lied|lying|hide|forgot|mistakes?|wrong)\b/, "false testimony misrepresentation correct error"],
  [/\b(early|earlier|90 days|soon|sooner|when can i|before (my |the )?(3|5|three|five))\b/, "90 days early filing"],
  [/\bhow (many days|much time|long) .*\b(in|inside) (the )?(us|usa|united states|country|america)\b/, "physical presence 30 months 913 days"],
  [/\bwent to\b.*\b(days?|weeks?|months?|years?)\b/, "absence absent trips continuous residence more than 6 months"],
  [/\bin (spanish|chinese|arabic|vietnamese|korean|hindi|russian|tagalog|portuguese|creole|another language)\b/, "native language interpreter english exemption 50 55 years"],
  [/\b(denied|deny|reject(ed)?|refused?|appeal)\b/, "denial denied hearing n-336 days"],
  [/\b(fingerprints?|biometrics?|photo)\b/, "biometric services fingerprints"],
  [/\b(army|navy|military|veteran|marines?)\b/, "military service armed forces honorable"],
  [/\b(job|work(ing)?|employer|unemployed)\b/, "employment employer"],
  [/\b(dual|two citizenships|two passports|give up|keep my (old |other )?(citizenship|passport|nationality))\b/, "renounce foreign allegiance oath abjure"],
];

/** "traveled", "travels" and "travel" count as one word. */
function stem(word: string): string {
  if (word.length < 5 || /\d/.test(word)) return word.replace(/(?<=[a-z]{3})s$/, "");
  return word
    .replace(/ies$/, "y")
    .replace(/(?<=[a-z]{3})(?:ings?|ed|es|s|e|ly)$/, "")
    .replace(/([bdgmnprt])\1$/, "$1");
}

const plain = (text: string) => text.toLowerCase().replace(/[’']/g, "'").replace(/\bn-400\b/g, "n400");

function terms(text: string): string[] {
  return plain(text)
    .replace(/'s?\b/g, "")
    .split(/[^\p{L}\p{N}-]+/u)
    .filter((w) => w.length > 1 && !COMMON.has(w))
    .map(stem);
}

interface Index {
  library: Library;
  docs: { counts: Map<string, number>; length: number; heading: Set<string> }[];
  found: Map<string, number>;
  average: number;
}

export function indexOf(library: Library): Index {
  const found = new Map<string, number>();
  const docs = library.passages.map((p) => {
    const heading = new Set(terms(`${p.h} ${library.sources[p.s].name.replace(/^.*(Part|Chapter) \w+[,:]/, "")}`));
    const words = terms(p.t);
    const counts = new Map<string, number>();
    for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
    for (const w of new Set([...counts.keys(), ...heading])) found.set(w, (found.get(w) ?? 0) + 1);
    return { counts, length: words.length, heading };
  });
  return { library, docs, found, average: docs.reduce((n, d) => n + d.length, 0) / Math.max(1, docs.length) };
}

/** Chapters for a few people only. They come up when the question is about them. */
const SPECIAL: readonly (readonly [RegExp, RegExp])[] = [
  [/part-i-/, /military|army|navy|marine|veteran|armed forces|soldier|service member|air force/],
  [/part-g-/, /spouse|husband|wife|marri|divorc|separat|widow|fianc|3 years|three years/],
  [/part-k-/, /certificate/],
];

/** How much of the question a passage has to be about. */
const ENOUGH = 0.34;
/** Words added from SAME count less than the learner's own. */
const ADDED = 0.6;

/** The best passages for `question`, best first. None when the texts are about something else. */
export function findPassages(index: Index, question: string, limit = 5): Passage[] {
  const { library, docs, found, average } = index;
  const asked = plain(question);
  const wanted = new Map<string, number>();
  for (const [said, official] of SAME) if (said.test(asked)) for (const w of terms(official)) wanted.set(w, ADDED);
  const known = wanted.size > 0;
  const own = new Set(terms(question));
  for (const w of own) wanted.set(w, 1);
  if (wanted.size === 0) return [];

  const rare = (w: string) => Math.log(1 + (docs.length - (found.get(w) ?? 0) + 0.5) / ((found.get(w) ?? 0) + 0.5));
  // A word the texts never use counts against all of them: the question may be about something else.
  // Not when it has a subject from SAME, as in "7 months in Mexico".
  const total = [...own].reduce((sum, w) => sum + rare(w), 0);

  const scored = docs.flatMap(({ counts, length, heading }, i) => {
    let score = 0;
    let covered = 0;
    for (const [w, weight] of wanted) {
      const n = counts.get(w) ?? 0;
      const inHeading = heading.has(w);
      if (n === 0 && !inHeading) continue;
      const often = (n * 2.2) / (n + 1.2 * (0.25 + 0.75 * (length / average)));
      score += weight * rare(w) * (often + (inHeading ? 0.8 : 0));
      covered += weight * rare(w);
    }
    if (score === 0 || (!known && covered / total < ENOUGH)) return [];
    const { url } = library.sources[library.passages[i].s];
    if (SPECIAL.some(([page, about]) => page.test(url) && !about.test(asked))) score *= 0.45;
    // The form, its instructions and the pages for applicants are easier to read than the manual.
    if (!url.includes("policy-manual")) score *= 1.15;
    return [{ i, score }];
  });
  scored.sort((a, b) => b.score - a.score);

  const best = scored[0]?.score ?? 0;
  const perSource = new Map<number, number>();
  const out: Passage[] = [];
  for (const { i, score } of scored) {
    if (out.length === limit || score < best * 0.5) break;
    const p = library.passages[i];
    // No more than two from one page, so that one long chapter doesn't take every place.
    const used = perSource.get(p.s) ?? 0;
    if (used === 2) continue;
    perSource.set(p.s, used + 1);
    out.push({ source: library.sources[p.s], heading: p.h, text: p.t });
  }
  return out;
}

/** What the AI reads. The numbers are how it says where a fact is from. */
export const asReference = (passages: readonly Passage[]): string =>
  passages.map((p, i) => `[${i + 1}] ${p.source.name}${p.heading ? ` > ${p.heading}` : ""}\n${p.text}`).join("\n\n");
