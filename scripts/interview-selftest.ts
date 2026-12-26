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
import { GREETING, PHRASES, SPEAKING_QUESTIONS, asksForHelp, asksToRepeat, civicsIntro, fullSpeakingPlan, givesUp, isPlainYesNo, ownSpeakingPlan, refuses, speakingPlan, withoutQuestion } from "../src/lib/interview/script";
import { canGoOn, forStorage, progress, scoresOf, startState, step, type InterviewEvent, type InterviewPlan, type TurnResult } from "../src/lib/interview/state";
import { joinWav, speechPieces } from "../src/lib/ai/wav";
import { FREE_CIVICS, answerLine, isFreeLine, knownLines, line, questionLine, questionOfAnswer, spokenAnswer, textOfLine } from "../src/lib/interview/lines";
import { freePlan, freeTurn } from "../src/lib/interview/free";
import { knownReply, quickSpeaking } from "../src/lib/interview/judge";
import { ABOUT_FIELDS, EVER_FIELDS, readForm } from "../src/lib/interview/my-form";
import { makeTrack } from "../src/components/listen/track";
import { CIVICS_RULES, changes, goodNews, passedAll, passedParts, type InterviewPart } from "../src/lib/interview/scores";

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
W.push(
  ["He led the United States during the Civil War.", "He lead the United States during the Civil War", true],
  ["Washington was the first President of the United States.", "Washington was the frist president of the United States", true],
  ["Washington was the first President of the United States.", "Washington was the fourth president of the United States", false],
  ["There are 50 stars on the flag.", "There are fivty stars on the flag", true],
  ["There are 50 stars on the flag.", "There are fifteen stars on the flag", false],
  ["The flag has 13 red and white stripes.", "The flag has thirty red and white stripes", false],
  ["Thomas Jefferson was the third President of the United States.", "Thomas Jefferson was the thrid President of the United States", true],
);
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
R.push(
  ["Who is the “Father of Our Country”?", "who's the father of our country", true],
  ["Who was the first President?", "how was the first president", false],
);
check("missing words are shown as written", checkWriting(WRITING[0], "Washington was").missing.join() === "first,President,United,States",
  checkWriting(WRITING[0], "Washington was").missing.join());
check("U.S. is shown as written", checkReading("How many U.S. senators are there?", "how many").missing.join() === "U.S.,senators", checkReading("How many U.S. senators are there?", "how many").missing.join());
for (const [s, h, ok] of R) check(`reading "${h}"`, checkReading(s, h).passed === ok);
check("the official word lists are complete", READING_WORDS.flatMap((g) => g.words).length === 64 && WRITING_WORDS.flatMap((g) => g.words).length === 75,
  `${READING_WORDS.flatMap((g) => g.words).length} and ${WRITING_WORDS.flatMap((g) => g.words).length}`);

console.log("\n== Mock interview ==");
const plans = Array.from({ length: 1500 }, () => speakingPlan());
check("three questions: about you, the form, a word", plans.every((p) => p.length === 3 && !p[0].meaning && !p[1].meaning && p[1].source.includes("N-400") && !!p[2].meaning));
const fullPlans = Array.from({ length: 1500 }, () => fullSpeakingPlan());
check("full: greeting, oath, name, then 12 more", fullPlans.every((p) => p.length === 15 && p[0].id === "greeting" && p[1].id === "oath" && !!p[1].intro && p[2].id === "name" && new Set(p).size === 15));
for (const [name, list, size] of [["short", plans, SPEAKING_QUESTIONS.length - 3], ["full", fullPlans, SPEAKING_QUESTIONS.length - 1]] as const)
  check(`every question comes up: ${name}`, new Set(list.flat().map((q) => q.id)).size === size, `${new Set(list.flat().map((q) => q.id)).size}/${size}`);
check("refuses the oath", ["No", "no, I don't", "I do not", "I can’t"].every(refuses) && !["I do", "Yes", "I swear", "I affirm", "I don't understand", "I don’t know what affirm means", "I can't hear you", "No problem, I do", "..."].some(refuses));
check("refuses in more words", ["No, sorry.", "I do not want to swear", "I won’t take the oath", "No, officer"].every(refuses));
for (const t of ["Can you repeat that?", "Could you say that again please", "Sorry?", "one more time", "more slowly please"]) check(`asks to repeat: "${t}"`, asksToRepeat(t));
for (const t of ["I don't understand", "What does affirm mean?", "what is that", "I do not understand the question"]) check(`asks for help: "${t}"`, asksForHelp(t));
for (const t of ["I work in a hospital", "No, never", "I am married", "Yes, I do", "My name is Ana", "I was born in Honduras"]) check(`just an answer: "${t}"`, !asksToRepeat(t) && !asksForHelp(t));
for (const t of ["Something you repeat many times", "You do it slowly", "I drive slowly", "It means again and again", "I ask for pardon"]) check(`an answer, not a request: "${t}"`, !asksToRepeat(t));
for (const t of ["Repeat please.", "Can you say it one more time?", "Please speak slowly", "Pardon?", "Sorry, what?"]) check(`asks to repeat: "${t}"`, asksToRepeat(t));
for (const t of ["Thank you.", "Please", "Officer.", "Thank you, officer"]) check(`not a yes or no: "${t}"`, !isPlainYesNo(t));
const WAR = "What war did the Americans fight to win independence from Britain?";
check("the question is not an answer", withoutQuestion(WAR, "What war did the Americans fight to win independence from Britain") === "");
check("the question first, then the answer", withoutQuestion(WAR, "What war did the Americans fight to win independence from Britain? The Revolutionary War").includes("revolutionary"));
check("an answer stays whole", withoutQuestion(WAR, "The War for Independence") === "The War for Independence");
check("no id twice", new Set(SPEAKING_QUESTIONS.map((q) => q.id)).size === SPEAKING_QUESTIONS.length);
check("asks to repeat", ["Can you repeat that please?", "Sorry?", "Say it again"].every(asksToRepeat) && !asksToRepeat("I live in Texas"));
for (const t of ["I don't know", "I don’t know.", "Sorry, I don't know the answer", "No idea", "I'm not sure."]) check(`gives up: "${t}"`, givesUp(t));
for (const t of ["I don't know, maybe Washington", "The Constitution", "no"]) check(`an answer: "${t}"`, !givesUp(t));
const LOST = ["I do not understand", "I did not understand the question", "No, I don't understand", "No understand", "No entiendo", "Yes, what does affirm mean?", "I am not sure what that means", "I have a question"];
for (const t of LOST) check(`not a yes or no: "${t}"`, asksForHelp(t) && (asksForHelp(t) || !isPlainYesNo(t)));
for (const t of ["yes", "No.", "Yes, I do", "No, I have not", "No, never", "Yes, officer", "I swear", "yes sir", "No I haven't", "I do"]) check(`plain yes or no: "${t}"`, isPlainYesNo(t) && !asksForHelp(t));
for (const t of ["", "...", "banana", "I live in Texas", "Yes but it was a long time ago", "I have a dog", "No tengo"]) check(`needs the officer: "${t}"`, !isPlainYesNo(t));
const plan: InterviewPlan = { id: "x", full: false, speaking: ["name", "taxes", "word-spouse"], reading: [READING[0]], writing: [WRITING[0]], test: "2025" };
const turn = (part: InterviewPart, passed: boolean, extra: Partial<TurnResult> = {}): InterviewEvent => ({ type: "answered", reply: [line("Okay.")], turn: { part, question: "q", passed, heard: "secret", feedback: "secret", ...extra } });
const run = (events: InterviewEvent[], from = startState(plan)) => events.reduce(step, from);
const toCivics = [turn("speaking", true, { unchecked: true }), turn("speaking", false), turn("speaking", true), turn("reading", true), turn("writing", true)];
let st = run([{ type: "again", reply: [line("In other words")], heard: "what" }]);
check("a repeat stays on the question", st.phase === "speaking" && st.index === 0 && st.repeated === 1);
check("a new question starts without repeats", step(st, turn("speaking", true)).repeated === 0);
st = run(toCivics);
check("the parts come in order", run(toCivics.slice(0, 3)).phase === "reading" && run(toCivics.slice(0, 4)).phase === "writing" && st.phase === "civics" && st.index === 0);
check("an answer to another part changes nothing", step(st, turn("reading", true)) === st);
check("nothing personal is kept in the tab", !JSON.stringify(forStorage(run(toCivics.slice(0, 3)))).includes("secret"));
const three = Array.from({ length: 5 }, (_, i) => turn("civics", i < 3, { questionId: `c${i}` }));
let end = run(three, st);
check("ends after five civics questions", end.phase === "done" && progress(end) === 1 && progress(st) === 0.5 && end.turns.length === 10);
check("3 of 5 and 2 of 3 pass", passedAll(scoresOf(end)) && scoresOf(end).speaking.unchecked === 1 && scoresOf(end).civics.correct === 3);
end = run(Array.from({ length: 5 }, (_, i) => turn("civics", i < 2, { questionId: `c${i}` })), st);
check("2 of 5 does not pass", !passedParts(scoresOf(end)).civics && passedParts(scoresOf(end)).reading);
check("counting an answer changes the result", passedAll(scoresOf(step(end, { type: "accept", turn: end.turns.find((t) => t.part === "civics" && !t.passed)! }))));
check("one of three about you does not pass", !passedParts(scoresOf(run([turn("speaking", true), turn("speaking", false), turn("speaking", false)]))).speaking);
const known = [0, 1].map((i) => (three[i] as Extract<InterviewEvent, { type: "answered" }>).turn);
st = step(st, three[0]);
check("a lost answer comes back", step(st, { type: "civics-sync", turns: known }).index === 2 && step(st, { type: "civics-sync", turns: known.slice(0, 1) }) === st);
check("the fifth one ends it", step(st, { type: "civics-sync", turns: [...known, ...known, known[0]] }).phase === "done");
check("same share as the real tests", [CIVICS_2025, CIVICS_2008].every((t) => t.need / t.asked === CIVICS_RULES.need / CIVICS_RULES.asked));

const fullPlan: InterviewPlan = { ...plan, full: true, reading: READING.slice(0, 3), writing: WRITING.slice(0, 3) };
const fullStart = run([turn("speaking", true), turn("speaking", true), turn("speaking", true)], startState(fullPlan));
check("full: a second try after a wrong sentence", step(fullStart, turn("reading", false)).phase === "reading" && step(fullStart, turn("reading", false)).index === 1);
check("full: one right sentence is enough", step(step(fullStart, turn("reading", false)), turn("reading", true)).phase === "writing");
check("full: three wrong sentences end it", run([1, 2, 3].map(() => turn("reading", false)), fullStart).phase === "writing");
const fullCivics = run([turn("reading", true), turn("writing", false), turn("writing", true)], fullStart);
const answers = (list: string) => [...list].map((c, i) => turn("civics", c === "1", { questionId: `f${i}` }));
for (const [test, list, over, name] of [
  ["2025", "1".repeat(12), true, "12 right"],
  ["2025", "1".repeat(11) + "0".repeat(8), false, "11 right, 8 wrong"],
  ["2025", "0".repeat(9), true, "9 wrong"],
  ["2025", "1".repeat(11) + "0".repeat(8) + "1", true, "12 of 20"],
  ["2008", "1".repeat(6), true, "6 right"],
  ["2008", "0".repeat(4) + "1".repeat(5), false, "5 right, 4 wrong"],
  ["2008", "0".repeat(5), true, "5 wrong"],
] as const) {
  const last = run(answers(list), { ...fullCivics, plan: { ...fullPlan, test } });
  check(`full ${test}: ${over ? "stops at" : "goes on with"} ${name}`, (last.phase === "done") === over && (!over || passedParts(scoresOf(last)).civics === [...list].filter((c) => c === "1").length >= (test === "2025" ? 12 : 6)));
}
const fullEnd = scoresOf(run(answers("011111111111" + "1"), fullCivics));
check("full: scores count what was asked", fullEnd.full === true && fullEnd.civics.asked === 13 && fullEnd.civics.need === 12 && fullEnd.writing.tries === 2 && passedAll(fullEnd), JSON.stringify(fullEnd));
const before = scoresOf(run([...toCivics.slice(0, 3), turn("reading", false), turn("writing", true), ...answers("11000")]));
const after = scoresOf(run([...toCivics, ...answers("11111")]));
check("progress in words", goodNews(changes(before, after)) === "Your civics went from 2 of 5 to 5 of 5.", goodNews(changes(before, after)) ?? "");
check("progress in every part", changes(before, after).map((c) => c.trend).join() === "same,up,same,up" && changes(after, before)[3].trend === "down" && goodNews(changes(after, before)) === null);

const tooEarly = { ...run(answers("111110" + "00000000"), fullCivics), sessionId: "s" };
const wrongOne = tooEarly.turns.find((t) => t.part === "civics" && !t.passed)!;
const counted = step(tooEarly, { type: "accept", turn: wrongOne });
const resumed = step(counted, { type: "resume" });
check("goes on when a counted answer means it stopped too early", !canGoOn(tooEarly) && step(tooEarly, { type: "resume" }) === tooEarly && canGoOn(counted) && resumed.phase === "civics" && resumed.index === 14);
check("then the next answer ends or continues it", step(resumed, turn("civics", false)).phase === "done" && step(resumed, turn("civics", true)).index === 15);
check("the short one never goes on", !canGoOn({ ...end, sessionId: "s" }) && !canGoOn({ ...step(end, { type: "accept", turn: end.turns.find((t) => !t.passed)! }), sessionId: "s" }));
const sworn = (ok: boolean) => scoresOf(run([turn("speaking", true), turn("speaking", ok), turn("speaking", true)], startState({ ...fullPlan, speaking: ["greeting", "oath", "name"] })));
check("no oath, no pass", passedParts(sworn(true)).speaking && !passedParts(sworn(false)).speaking && sworn(false).speaking.clear === 2 && sworn(false).speaking.oath === false);
const shortBest = scoresOf(run([...toCivics, ...answers("11111")]));
check("5 of 5, then 12 of 14, is not lower", changes(shortBest, { ...fullEnd, civics: { correct: 12, asked: 14, need: 12 } })[3].trend === "same");

console.log("\n== The officer's voice ==");
const lines = knownLines();
check("every line has its own id and is found again", new Set(lines.map((l) => l.id)).size === lines.length && lines.every((l) => textOfLine(l.id!) === l.text), `${lines.length} lines`);
check("unknown text has no recording", line("Say anything").id === undefined && textOfLine("t-x") === undefined);
check("pieces are short enough and complete", [...lines.map((l) => l.text), ...rows.map((r) => r.stem), "a".repeat(450)].every((t) => speechPieces(t, 200).every((p) => p.length <= 200 && p) && speechPieces(t, 200).join("").replaceAll(" ", "") === t.replaceAll(" ", "")));
const wav = (data: number[], { size = data.length, rate = 24000, extra = false } = {}) => {
  const b = Buffer.alloc(44 + data.length);
  b.write("RIFF", 0); b.writeUInt32LE(0xffffffff, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(size, 40);
  Buffer.from(data).copy(b, 44);
  return extra ? Buffer.concat([b.subarray(0, 36), Buffer.from("LIST\x03\0\0\0abc\0", "latin1"), b.subarray(36)]) : b;
};
const joined = joinWav([wav([1, 2, 3, 4], { size: 0xffffffff }), wav([5, 6], { extra: true })]);
check("recordings are joined and get their real size", joined?.length === 50 && joined.readUInt32LE(40) === 6 && joined.readUInt32LE(4) === 42 && joined.subarray(44).join() === "1,2,3,4,5,6");
check("anything else is refused", joinWav([Buffer.from("not a recording at all")]) === null && joinWav([wav([1, 2]), wav([1, 2], { rate: 8000 })]) === null && joinWav([]) === null && joinWav([wav([])]) === null);

console.log("\n== The free interview ==");
type Civic = { id: string; stem: string; options: { need: number }; answer: { accepted: string[]; note?: string } };
const civic = (version: "2025" | "2008") =>
  FREE_CIVICS[version].map((n) => {
    const r = rows.find((q) => q.id === questionId(version, n)) as unknown as Civic;
    return { id: r.id, stem: r.stem, accepted: r.answer.accepted, need: r.options.need, note: null };
  });
const FIRST_LINES = [line(GREETING), line(PHRASES.reading), line(PHRASES.writing), line(PHRASES.closing), line(civicsIntro(5, false))];
for (const version of ["2025", "2008"] as const) {
  const questions = civic(version);
  const said: Record<string, string> = { oath: "I do", "other-names": "No", working: "I work in a hospital", voted: "No, never", "word-spouse": "husband or wife" };
  const play = (answer: (stage: string, item: string) => string) => {
    let s = startState(freePlan("x", version));
    const lines = [...FIRST_LINES];
    for (let i = 0; i < 60 && s.phase !== "done"; i++) {
      const stage = s.phase;
      const item = stage === "speaking" ? s.plan.speaking[s.index] : stage === "civics" ? questions[s.index].id : s.plan[stage][s.index];
      if (stage === "writing") {
        lines.push(line(item));
        s = step(s, { type: "answered", reply: [line(PHRASES.good)], turn: { part: "writing", question: item, passed: true } });
        continue;
      }
      const q = SPEAKING_QUESTIONS.find((x) => x.id === item);
      if (q) lines.push(line(q.text), ...(q.intro ? [line(q.intro)] : []));
      if (stage === "civics") lines.push(questionLine(item, questions[s.index].stem));
      const reply = freeTurn({ stage, item, repeated: s.repeated }, answer(stage, item), questions, "Missing:");
      if (reply.type === "silent") throw new Error("silent");
      lines.push(...reply.reply);
      s = step(s, reply);
    }
    return { s, lines };
  };
  const good = play((stage, item) => (stage === "speaking" ? said[item] : stage === "reading" ? item : questions.find((q) => q.id === item)!.accepted.slice(0, 1).join()));
  const scores = scoresOf(good.s);
  check(`${version}: good answers pass`, good.s.phase === "done" && passedAll(scores) && scores.free === true && !scores.full, JSON.stringify(scores));
  check(`${version}: one answer nobody checked`, scores.speaking.unchecked === 1);
  check(`${version}: everything that is said has a recording`, good.lines.every((l) => l.id && isFreeLine(l.id)), `${new Set(good.lines.map((l) => l.id)).size} lines`);
  for (const [name, text] of [["nothing", ""], ["repeat", "Can you repeat that?"], ["help", "I don't understand the question"], ["nonsense", "banana"]] as const) {
    const { s, lines } = play(() => text);
    check(`${version}: "${name}" ends and is not passed`, s.phase === "done" && !passedAll(scoresOf(s)) && lines.every((l) => l.id && isFreeLine(l.id)));
  }
  check(`${version}: no question whose answer changes`, questions.every((q) => q.accepted.length > 0 && !/president of the united states now|governor|senator|speaker|chief justice/i.test(q.stem)));
}
check("other lines need full access", !isFreeLine(line("What is your date of birth?").id!) && !isFreeLine(`q-${questionId("2025", 1)}`));

const freeSays = (item: string, heard: string, repeated = 0) => {
  const reply = freeTurn({ stage: "speaking", item, repeated }, heard, [], "Missing:");
  return reply.type === "answered" ? (reply.turn.unchecked ? "unchecked" : reply.turn.passed) : reply.type;
};
check("the oath needs a yes", ["I do", "Yes", "Yes, I swear", "I promise to tell the truth"].every((x) => freeSays("oath", x) === true) && freeSays("oath", "banana") === "again" && freeSays("oath", "banana", 2) === false && freeSays("oath", "no no no") !== true && freeSays("oath", "I don't know") === false);
check("a word needs its meaning", ["husband or wife", "husband", "my wife"].every((x) => freeSays("word-spouse", x) === true) && freeSays("word-spouse", "a house") === false);
check("giving up is not an answer", ["working", "other-names", "word-spouse"].every((x) => freeSays(x, "I don't know") === false) && freeSays("working", "At a bank") === "unchecked");

console.log("\n== The learner's own form ==");
const asked = (id: string) => SPEAKING_QUESTIONS.find((q) => q.id === id)!;
const mine = new Set(["working", "last-trip", "times-married", "voted", "arrested"]);
const ownShort = Array.from({ length: 300 }, () => ownSpeakingPlan(false, (id) => mine.has(id)));
check("short: asks what is filled in", ownShort.every((p) => p.length === 6 && ["working", "last-trip", "times-married", "voted", "arrested"].every((id) => p.some((q) => q.id === id)) && !!p[5].meaning));
const ownFull = Array.from({ length: 300 }, () => ownSpeakingPlan(true, (id) => mine.has(id)));
check("full: the oath, and what is filled in", ownFull.every((p) => p.length === 19 && new Set(p).size === 19 && p[1].id === "oath" && [...mine].every((id) => p.some((q) => q.id === id))));
check("nothing filled in: no question about marriages", Array.from({ length: 300 }, () => ownSpeakingPlan(true, () => false)).every((p) => p.length === 19 && !p.some((q) => q.id === "times-married")));
const compare = (id: string, heard: string, form: string, repeated = 0) => quickSpeaking(asked(id), heard, repeated, form);
check("the same yes or no", compare("voted", "No, never", "No")?.verdict === "good" && compare("arrested", "Yes", "Yes")?.verdict === "good" && compare("arrested", "Yes, I have", "Yes")?.verdict === "good");
check("another yes or no: asked again, then not clear", compare("arrested", "No", "Yes")?.verdict === "again" && compare("arrested", "No, never", "Yes", 1)?.verdict === "again" && compare("arrested", "No, never", "Yes", 2)?.verdict === "bad" && compare("voted", "Yes", "No")?.mismatch === true);
check("a name counts as yes", compare("other-names", "Yes", "Ana Lopez")?.verdict === "good" && compare("other-names", "No", "Ana Lopez")?.verdict === "again" && compare("other-names", "No", "None")?.verdict === "good");
check("nothing on the form is a no", ["N/A", "n/a", "NA", "Not applicable", "nothing", "-", "I have none", "No other names"].every((form) => compare("other-names", "No", form)?.verdict === "good" && compare("other-names", "Yes", form)?.verdict === "again"));
check("a name that starts with No is a name", compare("other-names", "No", "No Van Tran")?.mismatch === true && compare("other-names", "Yes", "Noel Diaz")?.verdict === "good");
check("anything longer goes to the AI", compare("other-names", "Yes, Ana Lopez", "Ana Lopez") === null && compare("working", "At a bank", "Nurse, City Hospital") === null);
check("what is said then has a recording", knownReply(compare("arrested", "No", "Yes")!.reply, line(asked("arrested").text))?.every((l) => l.id) === true);
check("every field belongs to a question", [...ABOUT_FIELDS, ...EVER_FIELDS].every((f) => asked(f.id)) && ABOUT_FIELDS.length === 11);
check("only known answers are read", JSON.stringify(readForm('{"working":" Nurse ","x":"y","voted":3,"living":""}')) === '{"working":"Nurse"}' && Object.keys(readForm("oops")).length === 0 && Object.keys(readForm("[1]")).length === 0);
const kept = forStorage({ ...startState(freePlan("x", "2025")), turns: [{ part: "speaking", question: "q", passed: false, heard: "a", form: "secret", mismatch: true }] });
check("the browser tab doesn't keep it", !JSON.stringify(kept).includes("secret"));

console.log("\n== Listening ==");
const spoken = (rows as unknown as Civic[]).filter((r) => r.answer.accepted.length > 0).map((r) => spokenAnswer({ accepted: r.answer.accepted, need: r.options.need }));
const badly = spoken.filter((t) => /[()]|\s{2}|\s[.,]/.test(t) || !/[.?!]$/.test(t));
check("answers can be read out", spoken.length === 220 && badly.length === 0, `${spoken.length} answers ${badly.join(" | ")}`);
check("numbers are said once", spokenAnswer({ accepted: ["Six (6) years"], need: 1 }) === "Six years." && spokenAnswer({ accepted: ["(U.S.) Constitution"], need: 1 }) === "U.S. Constitution.");
const al = answerLine(questionId("2025", 1), "Republic.");
check("its address leads back to the question", questionOfAnswer(al.id!) === questionId("2025", 1) && questionOfAnswer("q-x") === null && al.id !== answerLine(questionId("2025", 1), "Other.").id);
const bytes = (b: Buffer): ArrayBuffer => new Uint8Array(b).buffer;
const clip = (n: number) => bytes(joinWav([wav(Array.from({ length: n }, (_, i) => i % 200))])!);
const track = makeTrack(clip(48000), clip(24000), 5);
check("question, silence, answer in one file", track?.questionEnds === 1 && track.answerStarts === 6 && track.file.size === 44 + 48000 + 5 * 48000 + 24000 + 1.5 * 48000);
check("other files are refused", makeTrack(new ArrayBuffer(10), clip(10), 3) === null && makeTrack(clip(10), bytes(Buffer.alloc(100)), 3) === null);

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
  check("clean names that contain the last name", people.filter((p) => p.name).every((p) => /^[\p{L}][\p{L} .'’‘,"“”()-]+$/u.test(p.name) && p.name.includes(p.last)),
    people.filter((p) => p.name && !/^[\p{L}][\p{L} .'’‘,"“”()-]+$/u.test(p.name) || !p.name.includes(p.last)).map((p) => p.name).join(", "));
  check("Maine: suffix in the right place", senators.get("ME")?.some((p) => p.name === "Angus S. King, Jr.") === true, senators.get("ME")?.map((p) => p.name).join());
  console.log("  Texas:", senators.get("TX"), governors.get("TX"), house.get("TX")?.length);
}

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
process.exit(failures ? 1 : 0);
