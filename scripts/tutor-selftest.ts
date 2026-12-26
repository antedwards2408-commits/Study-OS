// Checks what the tutor looks up: does an ordinary question find the right official USCIS text?
//   npx tsx scripts/tutor-selftest.ts [-v]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { findPassages, indexOf, type Library } from "../src/lib/ai/uscis/search";
import { splitSources, withSources } from "../src/lib/ai/uscis/sources";

const library = JSON.parse(readFileSync(join(__dirname, "../src/lib/ai/uscis/library.json"), "utf8")) as Library;
const index = indexOf(library);
let failures = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) return;
  failures++;
  console.log(`  FAIL ${name}${detail && `\n       ${detail}`}`);
};

/** A question, and something that one of the passages found for it has to say. */
const ASKED: readonly (readonly [string, RegExp])[] = [
  ["How long can I travel outside the United States?", /more than 6 months/i],
  ["i went to mexico for 7 months is that a problem", /more than 6 months/i],
  ["Can I apply before 5 years?", /90 (calendar )?days/i],
  ["I got a DUI 3 years ago", /driving under the influence/i],
  ["do i have to tell them about a speeding ticket", /traffic/i],
  ["I was arrested but never charged. Do I need to say it?", /arrest/i],
  ["I smoked weed, is that ok?", /marijuana/i],
  ["what happens if i owe taxes", /(owe|overdue|tax)/i],
  ["Can I take the test in Spanish? I am 56", /55/],
  ["My mother is 67 and has had her green card for 25 years", /65/],
  ["My father has dementia. Does he have to take the test?", /N-648/],
  ["What happens if I fail the test?", /(second|two) (opportunit|attempt|examination|chance)|re-?examin/i],
  ["I am divorced from my US citizen husband, can I still apply with 3 years?", /divorce/i],
  ["how much does it cost", /fee/i],
  ["Can I get the fee waived?", /fee waiver|reduced fee|fee reduction/i],
  ["What should I bring to my interview?", /(bring|original)/i],
  ["I moved to a new house after I applied", /address/i],
  ["Can I change my name when I become a citizen?", /name/i],
  ["I did not register for selective service", /selective service/i],
  ["I voted by mistake", /vote/i],
  ["What if I can't go to my interview?", /(reschedul|appear)/i],
  ["My application was denied, what now?", /(N-336|hearing)/i],
  ["Can I refuse to carry a gun in the oath?", /bear arms/i],
  ["what is good moral character", /moral character/i],
  ["How many days do I have to be in the US?", /(913|30 months|physical(ly)? presen)/i],
  ["Do I need a lawyer?", /(lawyer|attorney|legal)/i],
  ["What does part 11 ask?", /Have you EVER/],
  ["who can be my interpreter", /interpreter/i],
  ["I owe child support", /child support/i],
  ["do i have to give up my old passport or citizenship", /(renounce|foreign)/i],
  ["When do I get my certificate of naturalization?", /certificate of naturalization/i],
  ["Which edition of the form do I use?", /01\/30\/26/],
];
for (const [question, says] of ASKED) {
  const found = findPassages(index, question);
  if (process.argv.includes("-v")) {
    console.log(`\n${question}`);
    for (const p of found) console.log(`   ${says.test(p.text) ? "*" : " "} ${p.source.name.slice(0, 62)} > ${p.heading.slice(0, 80)}`);
  }
  check(`finds: ${question}`, found.slice(0, 4).some((p) => says.test(p.text)), found.map((p) => p.heading).join(" / "));
  const words = found.reduce((n, p) => n + p.text.split(/\s+/).length, 0);
  check(`not too long: ${question}`, words < 1700, `${words} words`);
}

for (const question of ["What is the best pizza recipe?", "write me a python script", "hola", "", "¿Puedo viajar a México?"]) {
  const found = findPassages(index, question);
  check(`finds nothing: ${question}`, found.length === 0, found.map((p) => p.heading).join(" / "));
}

const two = findPassages(index, "How long can I travel outside the United States?");
const shown = withSources("Up to 6 months is usually fine [1]. Longer can be a problem [1, 2][9]【2†L3】.", two, "Official sources:");
check("numbers go, pages come", !/\[\d/.test(shown) && shown.includes(two[0].source.url) && shown.startsWith("Up to 6 months is usually fine. Longer can be a problem."), shown);
check("sources come off again", splitSources(shown).text === "Up to 6 months is usually fine. Longer can be a problem.");
check("pages can be read back", splitSources(shown).pages.length > 0 && splitSources(shown).pages[0].url === two[0].source.url);
check("no number, no source", withSources("Hello.", two, "Official sources:") === "Hello.");
check("every source is USCIS", library.sources.every((s) => s.url.startsWith("https://www.uscis.gov/")));
check("every passage has a source", library.passages.every((p) => library.sources[p.s] && p.t));

check("no invisible characters", !/[\u0000-\u0008\u000b-\u001f]/.test(library.sources.map((x) => x.name).join() + library.passages.map((p) => p.h + p.t.replace(/\n/g, " ")).join()));

console.log(failures ? `${failures} failed` : `tutor: ok, ${ASKED.length} questions, ${library.passages.length} passages read on ${library.read}`);
process.exit(failures ? 1 : 0);
