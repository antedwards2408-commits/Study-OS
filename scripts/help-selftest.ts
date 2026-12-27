// Checks the texts in the learner's own language (src/lib/exam/help): every official question, answer,
// explanation and officer's sentence has one in every language, and nothing is left over.
//   npx tsx scripts/help-selftest.ts [language codes]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ONE_QUESTION } from "../src/lib/exam/one-question";
import { READING, READING_WORDS, WRITING, WRITING_WORDS } from "../src/lib/exam/english-test";
import { findHelp, findNoteHelp, loadHelp, splitSource } from "../src/lib/exam/help";
import { countInOwnLanguage } from "../src/lib/exam/help/own-language";
import { WORD_DECKS } from "../src/lib/exam/words";
import { AFTER, IN_THE_ROOM, TROUBLE } from "../src/lib/guide";
import { LANGS, type Lang } from "../src/lib/i18n/languages";
import { makeT } from "../src/lib/i18n/translate";
import { OFFICER_LINES } from "../src/lib/interview/script";

type Row = { id: string; stem: string; rationale: string; answer: { accepted: string[]; note?: string } };
const sql = readFileSync(join(__dirname, "../supabase/seed/civics.sql"), "utf8");
const rows = JSON.parse(/\$civics\$([\s\S]*?)\$civics\$/.exec(sql)![1]) as Row[];
const old = rows.filter((r) => r.id.startsWith("e2008"));

let failures = 0;
function check(name: string, bad: readonly string[]) {
  if (bad.length === 0) return;
  failures++;
  console.log(`  FAIL ${name}: ${bad.length}\n${bad.slice(0, 8).map((b) => `       ${b.slice(0, 160)}`).join("\n")}`);
}

/** Notes with a date or a state are put together from a translated sentence. */
const fixed = (note: string) => !note.startsWith("This is the answer USCIS listed on");
const wanted = new Set([
  ...rows.flatMap((r) => [r.stem, ...r.answer.accepted, ...(r.answer.note && fixed(r.answer.note) ? [r.answer.note] : [])]),
  ...rows.map((r) => splitSource(r.rationale).body).filter(Boolean),
  ...OFFICER_LINES.flatMap((part) => part.lines.map((l) => l.text)),
  ...READING,
  ...WRITING,
  ...[...READING_WORDS, ...WRITING_WORDS].flatMap((g) => g.words),
  ...[...IN_THE_ROOM, ...AFTER, ...TROUBLE].flatMap((step) => step.says ?? []),
  ...WORD_DECKS.flatMap((d) => d.cards.map((c) => c.example)),
]);
const SCRIPT: Partial<Record<Lang, RegExp>> = {
  zh: /\p{Script=Han}/u,
  ar: /\p{Script=Arabic}/u,
  ko: /\p{Script=Hangul}/u,
  ru: /\p{Script=Cyrillic}/u,
  hi: /\p{Script=Devanagari}/u,
};
/** USCIS has no translation into these. */
const NONE_OFFICIAL: Lang[] = ["ru", "pt", "hi"];
const numbers = (text: string) => new Set(text.replace(/(\d)[,.\u0020\u00a0\u202f](?=\d{3}(?!\d))/g, "$1").match(/\d{3,}/g) ?? []);

/** Answers people could type for an official one, by its English. */
const PRESIDENT = "The President (of the United States)";
const TRICKY: Partial<Record<Lang, { right: [string, string][]; wrong: [string, string][] }>> = {
  es: {
    right: [[PRESIDENT, "el presidente"], [PRESIDENT, "Presidente de los Estados Unidos"], [PRESIDENT, "es el presidente"], ["Twenty-seven (27)", "veintisiete"], ["Twenty-seven (27)", "27"], ["Six (6) years", "seis años"], ["Six (6) years", "6 años"], ["Six (6) years", "seis"], ["(U.S.) Constitution", "la constitución"], ["(U.S.) Constitution", "la Constitucion de los Estados Unidos"]],
    wrong: [[PRESIDENT, "el vicepresidente"], [PRESIDENT, "el vice presidente"], [PRESIDENT, "no el presidente, el Congreso"], ["Six (6) years", "dieciséis"], ["Nine (9)", "diecinueve"], ["(U.S.) Constitution", "no es la constitución"], ["Twenty-seven (27)", "treinta y siete"], ["Twenty-seven (27)", "veintisiete mil"]],
  },
  pt: {
    right: [[PRESIDENT, "o presidente"], [PRESIDENT, "presidente dos Estados Unidos"], ["Twenty-seven (27)", "vinte e sete"], ["Six (6) years", "seis anos"], ["Six (6) years", "seis"], ["(U.S.) Constitution", "a constituição"]],
    wrong: [[PRESIDENT, "vice-presidente"], [PRESIDENT, "não é o presidente"], ["Six (6) years", "dezesseis"], ["Nine (9)", "dezenove"], ["Twenty-seven (27)", "vinte e um"]],
  },
  tl: {
    right: [[PRESIDENT, "ang Pangulo"], ["Six (6) years", "anim na taon"], ["Six (6) years", "anim"]],
    wrong: [[PRESIDENT, "Pangalawang Pangulo"], [PRESIDENT, "bise presidente"], [PRESIDENT, "hindi ang Pangulo"], ["Six (6) years", "labing-anim"], ["Nine (9)", "labing-siyam"]],
  },
  vi: {
    right: [[PRESIDENT, "Tổng thống"], [PRESIDENT, "tong thong"], [PRESIDENT, "Tổng thống Hoa Kỳ"], ["Six (6) years", "sáu năm"], ["Six (6) years", "sáu"], ["(U.S.) Constitution", "Hiến pháp"]],
    wrong: [[PRESIDENT, "Phó Tổng thống"], [PRESIDENT, "không phải Tổng thống"], ["Six (6) years", "mười sáu"], ["Nine (9)", "mười chín"]],
  },
  ar: {
    right: [[PRESIDENT, "الرئيس"], [PRESIDENT, "رئيس الولايات المتحدة"], ["Six (6) years", "ست سنوات"], ["(U.S.) Constitution", "الدستور"], ["Twenty-seven (27)", "٢٧"]],
    wrong: [[PRESIDENT, "نائب الرئيس"], [PRESIDENT, "ليس الرئيس"], ["Six (6) years", "ستة عشر"], ["Nine (9)", "تسعة عشر"]],
  },
  ht: {
    right: [[PRESIDENT, "Prezidan an"], ["Six (6) years", "sis an"], ["Six (6) years", "sis"], ["(U.S.) Constitution", "Konstitisyon an"]],
    wrong: [[PRESIDENT, "vis prezidan"], [PRESIDENT, "se pa prezidan an"], ["Six (6) years", "sèz"], ["Nine (9)", "diznèf"]],
  },
  ko: {
    right: [[PRESIDENT, "대통령"], [PRESIDENT, "미국 대통령입니다"], ["Nine (9)", "9개"], ["Six (6) years", "6년"], ["(U.S.) Constitution", "헌법"]],
    wrong: [[PRESIDENT, "부통령"], [PRESIDENT, "대통령이 아닙니다"], ["Nine (9)", "19명"], ["Nine (9)", "십구"], ["Six (6) years", "십육"]],
  },
  ru: {
    right: [[PRESIDENT, "президент"], [PRESIDENT, "Президент США"], ["Six (6) years", "шесть лет"], ["Six (6) years", "шесть"], ["(U.S.) Constitution", "Конституция"]],
    wrong: [[PRESIDENT, "вице-президент"], [PRESIDENT, "не президент"], ["Six (6) years", "шестнадцать"], ["Nine (9)", "девятнадцать"]],
  },
  hi: {
    right: [[PRESIDENT, "राष्ट्रपति"], [PRESIDENT, "अमेरिका के राष्ट्रपति"], ["Six (6) years", "छह साल"], ["Six (6) years", "छह"], ["(U.S.) Constitution", "संविधान"], ["Twenty-seven (27)", "२७"]],
    wrong: [[PRESIDENT, "उपराष्ट्रपति"], [PRESIDENT, "उप राष्ट्रपति"], [PRESIDENT, "राष्ट्रपति नहीं"], ["Six (6) years", "सोलह"], ["Nine (9)", "उन्नीस"]],
  },
  zh: {
    right: [[PRESIDENT, "总统"], [PRESIDENT, "美国总统"], [PRESIDENT, "總統"], [PRESIDENT, "是总统"], ["Twenty-seven (27)", "二十七"], ["Nine (9)", "九"], ["Six (6) years", "六年"], ["(U.S.) Constitution", "宪法"], ["(U.S.) Constitution", "憲法"]],
    wrong: [[PRESIDENT, "副总统"], [PRESIDENT, "不是总统"], ["Six (6) years", "十六年"], ["Nine (9)", "十九"], ["(U.S.) Constitution", "不是宪法"]],
  },
};

async function main() {
  const asked = process.argv.slice(2);
  for (const lang of LANGS) {
    if (lang === "en" || (asked.length > 0 && !asked.includes(lang))) continue;
    const help = (await loadHelp(lang))!;
    const { official, ours } = help;
    const all = { ...ours, ...official };
    const english = Object.keys(all);
    const text = (e: string) => all[e] ?? "";
    console.log(`${lang}: ${Object.keys(official).length} official, ${Object.keys(ours).length} ours`);
    check("no translation", [...wanted].filter((e) => !text(e).trim()));
    check("belongs to no text", english.filter((e) => !wanted.has(e)));
    check("official and ours at once", Object.keys(official).filter((e) => Object.hasOwn(ours, e)));
    check("official where USCIS has none", NONE_OFFICIAL.includes(lang) ? Object.keys(official) : []);
    // Only the 2008 list has official translations, and the 2025 questions that are the same.
    check("clean text", english.filter((e) => text(e) !== text(e).trim() || /[*_▪•\uf900-\ufaff\u0000-\u0009]| {2}|�/.test(text(e))));
    check("paragraphs", english.filter((e) => e.split("\n\n").length !== text(e).split("\n\n").length));
    check("a year or number is missing", Object.keys(ours).filter((e) => [...numbers(e)].some((n) => !numbers(ours[e]).has(n))));
    const script = SCRIPT[lang];
    if (script) check("not in its own letters", english.filter((e) => e.length > 12 && /[a-z]{3}/.test(e) && !script.test(text(e))));
    check("still English", english.filter((e) => e.length > 40 && text(e) === e));

    // The question on the landing page is copied from here.
    const supreme = "What is the supreme law of the land?";
    check("landing page question", ONE_QUESTION.find(([l]) => l === lang)?.[1] === text(supreme) ? [] : [supreme]);

    // Whoever gives the answer in their language is told that they know it.
    const pairs = (r: Row) => r.answer.accepted.map((a) => ({ english: a, text: findHelp(help, a)!.text }));
    check(
      "an answer in this language is not recognised",
      old.flatMap((r) => pairs(r).filter((p) => p.text !== p.english && countInOwnLanguage([p.text], pairs(r), lang) !== 1).map((p) => p.text)),
    );
    check("recognised in an unrelated answer", countInOwnLanguage(["xyz", "123456", "", "?"], pairs(old[0]), lang) ? ["xyz"] : []);
    const row = (accepted: string) => rows.find((r) => r.answer.accepted[0] === accepted)!;
    const says = (r: Row, answer: string) => countInOwnLanguage([answer], pairs(r), lang);
    const { right, wrong } = TRICKY[lang]!;
    check("right, but not recognised", right.filter(([key, answer]) => says(row(key), answer) !== 1).map(([, a]) => a));
    check("wrong, but recognised", wrong.filter(([key, answer]) => says(row(key), answer) !== 0).map(([, a]) => a));

    const dict = JSON.parse(readFileSync(join(__dirname, `../src/lib/i18n/${lang}.json`), "utf8")) as Record<string, string>;
    const t = makeT(lang, dict);
    check(
      "notes",
      [...rows.flatMap((r) => r.answer.note ?? []), "For Texas. You can change your state on the Your state page."].filter((n) => {
        const own = findNoteHelp(help, n, t)?.text;
        return !own || own.includes("{") || /This is the answer|You can change/.test(own);
      }),
    );
  }
  console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
  process.exit(failures ? 1 : 0);
}
void main();
