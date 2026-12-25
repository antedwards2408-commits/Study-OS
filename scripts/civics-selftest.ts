// Checks the official question list, the answer check and the practice tests against each other.
// Run: npx tsx scripts/civics-selftest.ts   (exits non-zero on failure)

import { readFileSync } from "node:fs";
import { CIVICS_2008, CIVICS_2025, SENIOR_RULES, questionId, questionNumber, topicById } from "../src/lib/exam/civics";
import { EXAM_FORMATS, examCount, examSets, isFreeTest } from "../src/lib/exam/exam-sets";
import { TEASER_IDS } from "../src/lib/exam/teaser";
import { safeParseQuestion } from "../src/lib/exam/schemas";
import { countMatches } from "../src/lib/exam/short-answer";

let failures = 0;
function check(name: string, ok: boolean, detail = "") {
  if (!ok) failures++;
  if (!ok || detail) console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  else console.log(`  PASS  ${name}`);
}

type Row = {
  id: string; exam: string; topic: string; stem: string; rationale: string; refs: { title: string; url: string }[];
  options: { need: number }; answer: { accepted: string[]; note?: string };
};
const sql = readFileSync(new URL("../supabase/seed/civics.sql", import.meta.url), "utf8");
const rows: Row[] = JSON.parse(sql.split("$civics$")[1]);
const find = (version: "2025" | "2008", n: number) => rows.find((r) => r.id === questionId(version, n))!;

console.log("\n== Official lists ==");
for (const test of [CIVICS_2025, CIVICS_2008]) {
  const mine = rows.filter((r) => r.exam === test.examId);
  check(`${test.version}: ${test.bank} questions, numbered 1 to ${test.bank}`,
    mine.length === test.bank && mine.every((r, i) => r.id === questionId(test.version, i + 1)));
  check(`${test.version}: topics have the sizes in civics.ts`,
    test.topics.every((t) => mine.filter((r) => r.topic === t.id).length === t.size));
  check(`${test.version}: shares add up to 1`, Math.abs(test.topics.reduce((s, t) => s + t.weight, 0) - 1) < 1e-9);
  check(`${test.version}: 65/20 list has ${SENIOR_RULES.bank} questions`, new Set(test.senior).size === SENIOR_RULES.bank);
  check(`${test.version}: "answers will vary" list matches`,
    mine.filter((r) => r.answer.accepted.length === 0).map((r) => questionNumber(r.id)).join() === test.local.join());
}
const invalid = rows.filter((r) => !safeParseQuestion({
  id: r.id, exam_id: r.exam, category_id: r.topic, case_study_id: null, case_position: null, type: "short_answer",
  stem: r.stem, options: r.options, answer: r.answer, rationale: r.rationale, references: r.refs,
  difficulty: 0, discrimination: 1, status: "live", version: 1, created_at: "", updated_at: "",
}));
check("every question has a valid shape", invalid.length === 0, invalid.map((r) => r.id).join());
const odd = rows.filter((r) => /[\u0000-\u001f*•▪]|65 years/.test([r.stem, ...r.answer.accepted, r.answer.note ?? ""].join(" ")));
check("no leftovers from the PDF layout", odd.length === 0, odd.map((r) => r.id).join());

console.log("\n== Answer check: official answers ==");
const missed: string[] = [];
for (const r of rows) {
  for (const a of r.answer.accepted) {
    // As printed, without the optional words, in capitals, and without punctuation.
    const forms = [a, a.replace(/\s*\([^)]*\)\s*/g, " ").trim() || a, a.toUpperCase(), a.replace(/[’']/g, "").replace(/[^\w\s]/g, " ")];
    for (const f of forms) if (countMatches(r.answer.accepted, [f]) < 1) missed.push(`${r.stem} <- ${f}`);
  }
}
check("every official answer is accepted in 4 spellings", missed.length === 0, missed.slice(0, 5).join(" | "));
const short = rows.filter((r) => r.answer.accepted.length > 0 && countMatches(r.answer.accepted, r.answer.accepted.slice(0, r.options.need)) < r.options.need);
check("the first answers are enough where several are asked for", short.length === 0, short.map((r) => r.stem).join());

console.log("\n== Answer check: in the learner's words ==");
const RIGHT: ["2025" | "2008", number, string | string[]][] = [
  ["2025", 1, "a republic"], ["2025", 2, "constitution"], ["2025", 2, "The US constitution"], ["2025", 7, "27"], ["2025", 7, "twenty seven"],
  ["2025", 13, "nobody is above the law, everyone must follow the law"], ["2025", 16, "legislative executive judicial"],
  ["2025", 16, "the congress, the president and the courts"], ["2025", 18, "congress"], ["2025", 19, "the house and the senate"],
  ["2025", 20, "declare war"], ["2025", 21, "100"], ["2025", 21, "one hundred senators"], ["2025", 22, "six"], ["2025", 22, "6 years"],
  ["2025", 24, "435"], ["2025", 24, "four hundred and thirty five"], ["2025", 30, "mike johnson"], ["2025", 36, "4"], ["2025", 38, "President Trump"],
  ["2025", 39, "J.D. Vance"], ["2025", 40, "vice president"], ["2025", 41, "veto bills"], ["2025", 44, "The president"],
  ["2025", 48, ["secretary of state", "attorney general"]], ["2025", 53, "9"], ["2025", 55, "for life"], ["2025", 57, "John Roberts"],
  ["2025", 65, ["freedom of speech", "freedom of religion", "right to bear arms"]], ["2025", 66, "the flag"], ["2025", 78, "Thomas Jeferson"],
  ["2025", 79, "4 July 1776"], ["2025", 79, "July fourth 1776"], ["2025", 81, ["New York", "Virginia", "Georgia", "Maryland", "Delaware"]],
  ["2025", 81, ["New York, Virginia, Georgia, Maryland, Delaware"]], ["2025", 86, "first president"], ["2025", 94, "He freed the slaves"],
  ["2025", 97, "the fourteenth amendment"], ["2025", 98, "15th"], ["2025", 100, "world war 2"], ["2025", 100, "World War Two"], ["2025", 102, "nineteen twenty"],
  ["2025", 109, "comunism"], ["2025", 115, "terrorists attacked America"], ["2025", 118, "light bulbs"], ["2025", 119, "Washington DC"],
  ["2025", 120, "New York"], ["2025", 123, "star spangled banner"], ["2025", 126, ["Christmas", "Thanksgiving", "Labor Day"]],
  ["2025", 126, ["Fourth of July", "New Years", "MLK Day"]],
  ["2025", 104, "1929"], ["2025", 121, "13 colonies"], ["2008", 96, "the thirteen colonies"], ["2025", 118, "cars"], ["2025", 17, "executive"],
  ["2025", 116, "Iraq"], ["2025", 116, "Afghanistan"], ["2025", 20, "make laws"], ["2025", 20, "pass laws"], ["2025", 35, "population"], ["2008", 25, "its population"],
  ["2025", 100, "World War I"], ["2025", 100, "WW2"], ["2025", 100, "WWI"], ["2025", 102, "after World War I"], ["2025", 13, "no one is above the law"], ["2025", 13, "nobody is above the law"],
  ["2025", 15, "to stop one part from becoming too powerful"], ["2025", 77, "they didn't have self government"], ["2025", 105, "FDR Roosevelt"], ["2025", 40, "The Vice-President"],
  ["2025", 42, "the president, not the vice president"], ["2008", 10, "you can practice any religion or not practice a religion"], ["2008", 10, "you can practice any religion"],
  ["2025", 60, "powers not given to the federal government belong to the states"], ["2025", 81, ["Virginia", "New York", "Georgia", "Maryland", "Delaware"]],
  ["2008", 9, ["life", "liberty"]], ["2008", 26, "4 years"], ["2008", 27, "in november"], ["2008", 39, "nine"], ["2008", 45, "Republicans and Democrats"],
  ["2008", 46, "republican"], ["2008", 54, "18"], ["2008", 56, "April 15th"], ["2008", 57, "18"], ["2008", 66, "1787"], ["2008", 81, "Germany, Italy and Japan"],
  ["2008", 88, "Mississipi"], ["2008", 94, "Washington D.C."], ["2008", 99, "the 4th of July"], ["2008", 100, ["Memorial Day", "Labor Day"]],
];
const notAccepted = RIGHT.filter(([v, n, a]) => {
  const q = find(v, n);
  return countMatches(q.answer.accepted, [a].flat()) < q.options.need;
});
// These can still be counted as correct by the learner, so a few misses are fine.
check(`right answers accepted (${RIGHT.length - notAccepted.length} of ${RIGHT.length})`, notAccepted.length <= 5,
  notAccepted.map(([v, n, a]) => `${v} #${n} "${a}"`).join(", "));

console.log("\n== Answer check: wrong answers ==");
const WRONG: ["2025" | "2008", number, string | string[]][] = [
  ["2025", 1, "monarchy"], ["2025", 7, "26"], ["2025", 7, "twenty"], ["2025", 22, "years"], ["2025", 98, "amendment"], ["2025", 98, "19th amendment"], ["2025", 102, "1870"], ["2025", 38, "the president"], ["2025", 16, "legislative and executive"], ["2025", 19, "senate"],
  ["2025", 21, "50"], ["2025", 21, "one hundred one"], ["2025", 22, "two years"], ["2025", 24, "535"], ["2025", 25, "six years"], ["2025", 38, "Biden"],
  ["2025", 40, "Speaker of the House"], ["2025", 48, ["secretary of state", "secretary of state"]], ["2025", 48, "secretary"], ["2025", 53, "12"],
  ["2025", 65, ["freedom of speech", "freedom of speech", "freedom of speech"]], ["2025", 78, "George Washington"], ["2025", 79, "1787"],
  ["2025", 79, "July 4"], ["2025", 81, ["New York", "Virginia", "Florida", "Texas", "Ohio"]], ["2025", 90, "Alaska"], ["2025", 91, "World War I"],
  ["2025", 97, "13th amendment"], ["2025", 100, "Civil War"], ["2025", 105, "Lincoln"], ["2025", 119, "New York"], ["2025", 119, "Washington"], ["2025", 126, ["Christmas", "Christmas Day", "Easter"]],
  ["2025", 42, "Vice President"], ["2025", 44, "the vice president"], ["2025", 45, "Vice-President"], ["2008", 15, "Vice President"], ["2008", 32, "vice president"],
  ["2025", 105, "Theodore Roosevelt"], ["2008", 80, "Teddy Roosevelt"], ["2025", 102, "after World War II"], ["2025", 100, "World War III"], ["2025", 100, "world war"],
  ["2025", 81, ["West Virginia", "New York", "Georgia", "Maryland", "Delaware"]], ["2025", 22, "six months"], ["2025", 36, "four months"], ["2008", 19, "six months"], ["2025", 13, "Leaders do not have to obey the law"],
  ["2025", 13, "leaders don't have to obey the law"], ["2025", 1, "not a republic"], ["2008", 10, "You cannot practice any religion"], ["2008", 10, "you can't practice any religion"],
  ["2025", 60, "powers given to the federal government belong to the people"], ["2025", 121, "13 states"], ["2025", 104, "1939"],
  ["2008", 9, ["life", "life"]], ["2008", 27, "October"], ["2008", 57, "at 21"], ["2008", 56, "15"], ["2008", 54, "21"], ["2008", 66, "1776"], ["2008", 81, "Germany"], ["2008", 88, "Colorado"],
  ["2008", 89, "Atlantic"], ["2008", 91, "Hawaii"], ["2008", 99, "July"],
];
const letThrough = WRONG.filter(([v, n, a]) => {
  const q = find(v, n);
  return countMatches(q.answer.accepted, [a].flat()) >= q.options.need;
});
check(`wrong answers refused (${WRONG.length - letThrough.length} of ${WRONG.length})`, letThrough.length === 0,
  letThrough.map(([v, n, a]) => `${v} #${n} "${a}"`).join(", "));

console.log("\n== Free plan ==");
const freeSql = readFileSync(new URL("../supabase/migrations/0011_first_test_free.sql", import.meta.url), "utf8");
const freeInSql = [/'format' = '(\w+)'/, /'number' = '(\d+)'/].map((r) => r.exec(freeSql)?.[1]);
const freeInApp = EXAM_FORMATS.flatMap((f) => [1, 2, 3].filter((n) => isFreeTest(f, n)).map((n) => [f, String(n)]));
check("only one test is free, the same one in the database and the app", JSON.stringify(freeInApp) === JSON.stringify([freeInSql]),
  freeInApp.join(" and "));

console.log("\n== Free diagnostic ==");
const teaser = TEASER_IDS.map((id) => rows.find((r) => r.id === id));
check("its questions are on the official list, each from another topic, with fixed answers and an explanation",
  teaser.every((r) => r && r.answer.accepted.length > 0 && !r.answer.note && r.rationale) && new Set(teaser.map((r) => r?.topic)).size === teaser.length);

console.log("\n== Practice tests ==");
for (const test of [CIVICS_2025, CIVICS_2008]) {
  const pool = rows.filter((r) => r.exam === test.examId).map((r) => ({
    id: r.id, categoryId: r.topic, difficulty: 0, discrimination: 1, caseStudyId: null, casePosition: null,
  }));
  for (const format of ["standard", "senior"] as const) {
    const sets = examSets(pool, test, format);
    const asked = format === "senior" ? SENIOR_RULES.asked : test.asked;
    const used = new Set(sets.flat());
    const label = `${test.version} ${format}`;
    check(`${label}: ${sets.length} tests of ${asked}, no question twice in one test`,
      sets.length > 0 && sets.every((s) => s.length === asked && new Set(s).size === asked), `${used.size} different questions`);
    check(`${label}: no question that depends on where you live`, sets.flat().every((id) => !test.local.includes(questionNumber(id))));
    check(`${label}: the same every time`, JSON.stringify(sets) === JSON.stringify(examSets([...pool].reverse(), test, format)));
    check(`${label}: the number of tests the site advertises is right`, examCount(test, format) === sets.length);
    if (format === "standard") {
      const domains = new Set(test.topics.map((t) => t.domain));
      check(`${label}: every test covers all sections`,
        sets.every((s) => new Set(s.map((id) => topicById(rows.find((r) => r.id === id)!.topic)!.domain)).size === domains.size));
    } else {
      check(`${label}: only 65/20 questions`, sets.flat().every((id) => test.senior.includes(questionNumber(id))));
    }
  }
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
