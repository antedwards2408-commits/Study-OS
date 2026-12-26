import type { Lang } from "@/lib/i18n/languages";

// Did the learner give an official answer, but in their own language? Then they know it and only
// need the English words. Never used for the score: the test is in English. Pure: no I/O.
//
// It has to be the whole answer. Looking for the answer inside what they wrote would call "vice
// president", "not the president" and "sixteen" right. Better to miss one: people can still
// compare for themselves and count it.

/** What people add or leave out without changing the answer: articles, "it is", "I think", "of the U.S.". */
const EXTRA: Partial<Record<Lang, string>> = {
  es: "el la los las lo un una unos unas de del al a en y e o es son era fue eran fueron creo que estados unidos eeuu ee uu",
  pt: "o a os as de do da dos das em no na nos nas e ou sao era foi eram foram acho que estados unidos eua",
  tl: "ang ng mga sa si ni isang isa at ay ito po estados unidos",
  ht: "yon an a la lan yo nan ak se te mwen panse etazini",
  vi: "la cac nhung cua o va toi nghi nuoc hoa ky my",
  ar: "هو هي هم من في و ان اظن اعتقد ولايات متحده امريكا امريكيه امريكي",
  ru: "и в во на это был была были думаю что сша соединенных штатов",
  hi: "है हैं था थी थे के की का को में और यह मुझे लगता कि अमेरिका संयुक्त राज्य",
};
/** Written without spaces between words, or with endings joined to them: taken out of the text itself. */
const JOINED: Partial<Record<Lang, RegExp>> = {
  zh: /我认为|我觉得|美国|是|的|和|与|及|在/g,
  ko: /미국의?|입니다|이에요|예요/g,
};

/** The traditional characters of the official answers. USCIS's own Chinese texts are written with them. */
const TRADITIONAL =
  "亞亚佈布來来侷局係系個个們们倖幸倫伦傑杰傢家傾倾內内兩两剋克創创劃划動动務务勞劳區区協协卻却厤历參参員员唸念喬乔噹当嚮向囌苏國国圖图團团執执堅坚報报場场墜坠奧奥奮奋學学審审寫写將将對对導导屬属島岛幣币幫帮庫库強强彿佛後后從从徵征愛爱慘惨慶庆憲宪應应懞蒙戰战摺折撥拨擊击擬拟擴扩於于旂旗時时曆历曏向書书會会東东條条棄弃業业構构樓楼標标機机橫横權权歐欧歲岁歷历歸归殤殇殺杀毀毁決决沒没湯汤準准漢汉澤泽濛蒙濟济灣湾為为烏乌燈灯營营燬毁爭争爾尔犧牺獨独現现瑪玛環环產产甦苏當当發发監监盤盘眾众矇蒙確确礎础稅税種种穀谷積积窮穷競竞箇个節节簽签籤签糰团紀纪約约紋纹納纳紐纽紙纸紮扎終终組组結结給给統统經经維维緊紧線线緬缅緻致總总繫系繳缴續续羅罗義义聖圣聯联職职脩修脫脱膚肤與与舉举華华萊莱萬万蓆席蔘参蕭萧薩萨蘇苏蘭兰號号衕同衛卫補补裝装裡里製制襲袭覈核見见規规視视觸触訂订託托評评該该誕诞說说誰谁請请論论諸诸諾诺謝谢譭毁議议護护財财費费貿贸賀贺資资賓宾賢贤購购賽赛車车軍军軸轴轟轰辦办農农進进運运過过達达遜逊選选邁迈郵邮醣糖釋释鈔钞銀银錢钱錶表鎮镇鑄铸鑑鉴鑒鉴長长門门開开間间閣阁閤合關关陸陆隊队際际隸隶隻只離离電电靈灵響响項项須须預预頓顿領领顆颗題题額额願愿類类飛飞館馆馬马駐驻駕驾駛驶體体髮发鬚须鬥斗魯鲁鮮鲜麗丽麥麦麵面黨党齊齐齣出";
const SIMPLIFIED = new Map(Array.from({ length: TRADITIONAL.length / 2 }, (_, i) => [TRADITIONAL[2 * i], TRADITIONAL[2 * i + 1]]));

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    // Accents, and the short vowels of Arabic. Not the vowels of Hindi: those are letters.
    .replace(/[\u0300-\u036f\u064b-\u0655\u0670\u0640\u093c]/g, "")
    .normalize("NFC")
    .replace(/đ/g, "d")
    .replace(/ё/g, "е")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    // Arabic and Hindi digits.
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966));

const extras = new Map<Lang, Set<string>>();

/** The words that matter, as one text to compare. */
function core(text: string, lang: Lang): string {
  const words = plain(text)
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .map((word) => {
      if (word.length < 3) return word;
      if (lang === "ar" && word.length > 4) return word.replace(/^(وال|لل|ال)/, "");
      return lang === "ko" ? word.replace(/[은는을를의와과]$/, "") : word;
    })
    .filter(Boolean);
  const joined = JOINED[lang];
  if (joined) {
    const whole = [...words.join("")].map((c) => (lang === "zh" ? (SIMPLIFIED.get(c) ?? c) : c)).join("");
    return whole.replace(joined, "") || whole;
  }
  if (!extras.has(lang)) extras.set(lang, new Set(plain(EXTRA[lang] ?? "").split(" ")));
  const small = extras.get(lang)!;
  // An answer of only such words, like "the United States", stays as it is.
  return words.filter((w) => !small.has(w)).join(" ") || words.join(" ");
}

const PARENS = /\s*[(（]([^)）]*)[)）]/g;
/** "Seis (6) años" is also "seis años", "seis" and "6". Korean has "6 (6년)". */
function versions(text: string): string[] {
  const all = [text, text.replace(PARENS, " "), text.replace(/[()（）]/g, " ")];
  const number = /^([\s\S]*?)\s*[(（](\d[^)）]*)[)）]([\s\S]*)$/.exec(text);
  if (number) all.push(number[1], number[2], `${number[2]} ${number[3]}`);
  return all;
}

/**
 * How many different official answers the learner gave in their own language. `answers` pairs each
 * official answer with its translation; what stands in parentheses may be left out.
 */
export function countInOwnLanguage(
  given: readonly string[],
  answers: readonly { english: string; text: string }[],
  lang: Lang,
): number {
  const wanted = new Set(
    answers
      .filter(({ english, text }) => text !== english)
      .flatMap(({ text }) => versions(text).map((v) => core(v, lang)))
      .filter(Boolean),
  );
  // Several answers in one box count too: "speech, religion".
  const said = given.flatMap((g) => {
    const whole = core(g, lang);
    if (wanted.has(whole)) return [whole];
    return g.split(/[,;/\n،؛、，；]/).map((part) => core(part, lang));
  });
  return new Set(said.filter((s) => wanted.has(s))).size;
}
