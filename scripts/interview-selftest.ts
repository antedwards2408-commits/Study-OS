// Checks the mock interview, the English test, the state answers and the Spanish text.
//   npx tsx scripts/interview-selftest.ts
// With the three official lists saved in a folder (senators.xml, house.xml, governors.html),
// give that folder to check those too:  npx tsx scripts/interview-selftest.ts <folder>
import { readFileSync } from "node:fs";
import { CIVICS_2008, CIVICS_2025, questionId } from "../src/lib/exam/civics";
import { READING, READING_WORDS, WRITING, WRITING_WORDS, checkReading, checkWriting } from "../src/lib/exam/english-test";
import spanish from "../src/lib/exam/spanish.json";
import { HOME_STATES } from "../src/lib/gov/states";
import { parseGovernors, parseRepresentatives, parseSenators } from "../src/lib/gov/parse";
import { SPEAKING_ASKED, SPEAKING_QUESTIONS, asksForHelp, asksToRepeat, isPlainYesNo, speakingPlan } from "../src/lib/interview/script";
import { civicsOver, passedAll, passedParts } from "../src/lib/interview/scores";

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
type Row = { id: string; stem: string };
const seed = readFileSync(new URL("../supabase/seed/civics.sql", import.meta.url), "utf8");
const rows = JSON.parse(/\$civics\$([\s\S]*?)\$civics\$/.exec(seed)![1]) as Row[];

console.log("\n== Reading and writing ==");
const stems = new Set(rows.map((r) => r.stem));
const notOfficial = READING.filter((s) => !stems.has(s));
check("every sentence to read is an official civics question", notOfficial.length === 0, notOfficial.join(" | "));
check("no sentence twice", new Set(READING).size === READING.length && new Set(WRITING).size === WRITING.length);
check("every sentence passes when it is right", READING.every((s) => checkReading(s, s).passed) && WRITING.every((s) => checkWriting(s, s).passed));
check("every sentence fails when it is empty", READING.every((s) => !checkReading(s, "").passed) && WRITING.every((s) => !checkWriting(s, "").passed));
const mixed = WRITING.filter((s, i) => WRITING.some((o, j) => i !== j && checkWriting(s, o).passed));
check("no sentence passes for another one", mixed.length === 0, mixed.join(" | "));
const mixedReading = READING.filter((s, i) => READING.some((o, j) => i !== j && checkReading(s, o).passed));
check("no question passes for another one", mixedReading.length === 0, mixedReading.join(" | "));
const W: [sentence: string, written: string, passed: boolean][] = [
  ["There are 50 stars on the flag.", "there are fifty stars on the flag", true],
  ["There are 50 stars on the flag.", "There 50 star on flag", true],
  ["There are 50 stars on the flag.", "There are 15 stars on the flag.", false],
  ["There are 50 stars on the flag.", "There are 50 stars", false],
  ["Washington was the first President of the United States.", "washinton was the first presidant of the united states", true],
  ["Washington was the first President of the United States.", "Washington was the first President of the U.S.", false],
  ["Washington was the first President of the United States.", "Washington was the 1st Pres. of the United States", false],
  ["Washington was the first President of the United States.", "Lincoln was the first President of the United States.", false],
  ["The colors of the flag are red, white, and blue.", "The colors of the flag are red white blue", true],
  ["President Lincoln was born on February 12.", "President Lincoln was born on February twelve", true],
  ["President Lincoln was born on February 12.", "President Lincoln was born on February 22", false],
  ["Abraham Lincoln was the 16th President of the United States.", "Abraham Lincoln was the sixteenth president of the United States", true],
];
for (const [s, w, ok] of W) check(`writing "${w}"`, checkWriting(s, w).passed === ok);
const R: [sentence: string, heard: string, passed: boolean][] = [
  ["How many U.S. senators are there?", "how many United States senators are there", true],
  ["How many U.S. senators are there?", "how many u.s. senators are there", true],
  ["How many U.S. senators are there?", "how many senators", false],
  ["Who was the first President?", "who was first president", true],
  ["Who was the first President?", "who is the president", false],
  ["Who is the “Father of Our Country”?", "who is the father of our country", true],
  ["What is Memorial Day?", "what is Independence Day", false],
  ["Why does the flag have 50 stars?", "why does the flag have fifty stars", true],
];
for (const [s, h, ok] of R) check(`reading "${h}"`, checkReading(s, h).passed === ok);
check("the official word lists are complete", READING_WORDS.flatMap((g) => g.words).length === 64 && WRITING_WORDS.flatMap((g) => g.words).length === 75,
  `${READING_WORDS.flatMap((g) => g.words).length} and ${WRITING_WORDS.flatMap((g) => g.words).length}`);

console.log("\n== Mock interview ==");
const plans = Array.from({ length: 200 }, () => speakingPlan());
check("every plan has the same length and no question twice", plans.every((p) => p.length === SPEAKING_ASKED && new Set(p.map((q) => q.id)).size === p.length));
check("starts with the greeting and the oath", plans.every((p) => p[0].id === "greeting" && p[1].id === "oath"));
check("every question comes up", new Set(plans.flat().map((q) => q.id)).size === SPEAKING_QUESTIONS.length);
for (const t of ["Can you repeat that?", "Could you say that again please", "Sorry?", "one more time", "more slowly please"]) check(`asks to repeat: "${t}"`, asksToRepeat(t));
for (const t of ["I don't understand", "What does affirm mean?", "what is that", "I do not understand the question"]) check(`asks for help: "${t}"`, asksForHelp(t));
for (const t of ["I work in a hospital", "No, never", "I am married", "Yes, I do", "My name is Ana", "I was born in Honduras"]) check(`just an answer: "${t}"`, !asksToRepeat(t) && !asksForHelp(t));
check("plain yes and no", isPlainYesNo("Yes, I do") && isPlainYesNo("no") && !isPlainYesNo("I live in Texas") && !isPlainYesNo("Yes but it was a long time ago and I have to explain it"));
check("civics stops at 12 right, 9 wrong or 20 asked", civicsOver(CIVICS_2025, 12, 0) && civicsOver(CIVICS_2025, 3, 9) && !civicsOver(CIVICS_2025, 11, 8) && civicsOver(CIVICS_2025, 11, 9));
check("civics stops at 6 right or 5 wrong on the 2008 test", civicsOver(CIVICS_2008, 6, 0) && civicsOver(CIVICS_2008, 5, 5) && !civicsOver(CIVICS_2008, 5, 4));
const good = { speaking: { clear: 13, asked: 13 }, civics: { correct: 12, asked: 14, need: 12 }, reading: { passed: true, tries: 1 }, writing: { passed: true, tries: 2 } };
check("passes only with all four parts", passedAll(good) && !passedAll({ ...good, writing: { passed: false, tries: 3 } }) && !passedParts({ ...good, speaking: { clear: 5, asked: 13 } }).speaking);

console.log("\n== Spanish ==");
const es = spanish as Record<string, { q: string; a: string[] }>;
const ids = new Set(rows.map((r) => r.id));
check("every Spanish text belongs to a question", Object.keys(es).every((id) => ids.has(id)));
check("the whole 2008 list is there", Array.from({ length: 100 }, (_, i) => questionId("2008", i + 1)).every((id) => es[id]?.q));
check("no names of people in office", [28, 29, 40, 43, 46, 47].every((n) => es[questionId("2008", n)].a.length === 0));
check("clean text", Object.values(es).every((t) => !/\*|\s{2}|_/.test(t.q) && t.q.length > 8));

console.log("\n== States ==");
check("50 states, D.C. and 5 territories", HOME_STATES.length === 56 && new Set(HOME_STATES.map((s) => s.code)).size === 56);
const folder = process.argv[2];
if (folder) {
  const read = (f: string) => readFileSync(`${folder}/${f}`, "utf8");
  const states = HOME_STATES.filter((s) => s.kind === "state");
  const senators = parseSenators(read("senators.xml"));
  const house = parseRepresentatives(read("house.xml"));
  const governors = parseGovernors(read("governors.html"));
  const total = [...senators.values()].flat().length;
  check("senators: two for (nearly) every state", states.every((s) => (senators.get(s.code)?.length ?? 0) >= 1) && total >= 98 && total <= 100, `${total}`);
  check("representatives for every state", states.every((s) => house.get(s.code)?.length), `${[...house.values()].flat().length}`);
  check("a governor for every state and territory", HOME_STATES.every((s) => s.kind === "district" || governors.get(s.code)?.name), `${governors.size}`);
  const people = [...senators.values(), ...house.values()].flat().concat([...governors.values()].map((g) => ({ ...g, district: "" })));
  check("clean names that contain the last name", people.every((p) => /^[\p{L}][\p{L} .'’‘,"“”()-]+$/u.test(p.name) && p.name.includes(p.last)),
    people.filter((p) => !/^[\p{L}][\p{L} .'’‘,"“”()-]+$/u.test(p.name) || !p.name.includes(p.last)).map((p) => p.name).join(", "));
  console.log("  Texas:", senators.get("TX"), governors.get("TX"), house.get("TX")?.length);
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
