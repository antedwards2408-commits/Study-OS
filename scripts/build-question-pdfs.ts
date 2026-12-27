// The official questions as PDFs to print, one for each test, in public/pdf/.
//
//   npx tsx scripts/build-question-pdfs.ts [site address]
//
// The address is printed on every page and in the QR code. Run it again after connecting a domain
// or when supabase/seed/civics.sql changes, and commit the PDFs.
//
// Questions, answers and notes are the USCIS texts from the seed, word for word. Names of people
// in office are left out: paper can't be corrected, so there is a line to write them on.
//
// Needs Playwright with Chromium and pdftotext. Neither is a dependency of the site.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CIVICS_2008, CIVICS_2025, questionId, type CivicsTest } from "../src/lib/exam/civics";
import { QUESTION_PDF } from "../src/lib/exam/question-pdf";

type Row = { id: string; topic: string; stem: string; options: { need: number }; answer: { accepted: string[]; note?: string } };
type Page = {
  setContent(html: string): Promise<void>;
  evaluate(expression: string): Promise<unknown>;
  pdf(options: object): Promise<unknown>;
};
type Playwright = { chromium: { launch(): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }> } };

const ROOT = join(__dirname, "..");
const SITE = (process.argv[2] ?? "https://study-os-phi-eight.vercel.app").replace(/\/$/, "");
const HOST = SITE.replace(/^https?:\/\//, "");
/** What the seed says before the address when an answer is somebody's name today. */
const CAN_CHANGE = /^This is the answer USCIS listed on [^.]+\. It can change\. /;
const NEED = ["", "", "two", "three", "four", "five"];

const seed = readFileSync(join(ROOT, "supabase/seed/civics.sql"), "utf8");
const rows: Row[] = JSON.parse(`[${/\$civics\$\[([\s\S]*?)\]\$civics\$/.exec(seed)![1]}]`);
const byId = new Map(rows.map((row) => [row.id, row]));
const font = readFileSync(join(ROOT, "node_modules/next/dist/next-devtools/server/font/geist-latin.woff2")).toString("base64");
const qrFile = join(mkdtempSync(join(tmpdir(), "qr-")), "try.svg");
execFileSync("npx", ["-y", "qrcode@1.5.4", "-t", "svg", "-q", "0", "-o", qrFile, `${SITE}/try`], { stdio: "ignore" });
const qr = readFileSync(qrFile, "utf8");

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function item(test: CivicsTest, number: number, row: Row): string {
  const { accepted, note } = row.answer;
  const changes = note !== undefined && CAN_CHANGE.test(note);
  const answers = changes ? [] : accepted;
  const { need } = row.options;
  return `<li class="q">
    <span class="n">${number}${test.senior.includes(number) ? '<b class="star">★</b>' : ""}</span>
    <div>
      <h3>${esc(row.stem)}</h3>
      ${need > 1 ? `<p class="need">Say ${NEED[need]} of these.</p>` : ""}
      ${answers.length > 9 ? `<p class="many">${answers.map(esc).join(" <i>•</i> ")}</p>` : ""}
      ${answers.length > 0 && answers.length <= 9 ? `<ul>${answers.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
      ${note ? `<p class="note">${changes ? "This answer can change. " : ""}${esc(note.replace(CAN_CHANGE, ""))}</p>` : ""}
      ${answers.length === 0 ? '<p class="write">My answer:</p>' : ""}
    </div>
  </li>`;
}

function html(test: CivicsTest): string {
  let number = 0;
  let domain = "";
  const topics = test.topics.map((topic) => {
    const items = Array.from({ length: topic.size }, () => item(test, ++number, byId.get(questionId(test.version, number))!));
    const section = topic.domain === domain || topic.domain === topic.name ? "" : `<p class="domain">${esc(topic.domain)}</p>`;
    domain = topic.domain;
    // The heading stays with the first question.
    return `<div class="keep">${section}<h2>${esc(topic.name)}</h2><ol>${items[0]}</ol></div><ol>${items.slice(1).join("")}</ol>`;
  });
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${test.bank} US citizenship test questions and answers (${test.version} test) - PassN400</title><style>
@font-face{font-family:Geist;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{font:400 10.5pt/1.4 Geist;color:#0a0a0a}
ol,ul{list-style:none}
.top{display:flex;gap:24pt;align-items:flex-start;border-bottom:1pt solid #0a0a0a;padding-bottom:14pt;margin-bottom:14pt}
.top>div:first-child{flex:1}
.brand{font-weight:600;font-size:12pt;color:#0066cc}
h1{font-size:25pt;line-height:1.1;letter-spacing:-.03em;font-weight:600;margin:6pt 0 8pt;text-wrap:balance}
.lead{font-size:11.5pt;text-wrap:pretty}
.lead+.lead{margin-top:5pt}
.qr{width:104pt;text-align:center;font-size:9pt;line-height:1.3;font-weight:500;text-wrap:balance}
.qr svg{display:block;width:84pt;height:84pt;margin:0 auto 5pt}
.cols{columns:2;column-gap:24pt}
.keep{break-inside:avoid}
.keep:first-child .domain{margin-top:0}
.domain{font-size:9.5pt;color:#6e6e73;margin-top:10pt}
h2{font-size:14pt;line-height:1.2;letter-spacing:-.02em;font-weight:600;color:#0066cc;margin:2pt 0 4pt}
.q{display:flex;gap:7pt;break-inside:avoid;border-top:.5pt solid #d2d2d7;padding:6pt 0}
.n{width:24pt;flex:none;font-weight:600;color:#6e6e73}
.star{color:#0066cc;font-weight:400;margin-left:1pt}
.q>div{flex:1;min-width:0}
h3{font-size:10.5pt;font-weight:600;line-height:1.35}
.q ul li{padding-left:9pt;text-indent:-9pt}
.q ul li::before{content:"•";display:inline-block;width:9pt;text-indent:0;color:#6e6e73}
.need{font-size:9.5pt;font-weight:500;color:#0066cc}
.many i{color:#a1a1a6;font-style:normal}
.note{font-size:9pt;line-height:1.35;color:#515156;margin-top:2pt;overflow-wrap:anywhere}
.write{border-bottom:.75pt solid #86868b;font-size:9pt;color:#515156;padding-top:9pt;margin-right:4pt}
.end{break-inside:avoid;margin-top:16pt;border-top:1pt solid #0a0a0a;padding-top:10pt;font-size:9.5pt;color:#515156}
.end p+p{margin-top:4pt}
</style></head><body>
<header class="top"><div>
  <p class="brand">PassN400</p>
  <h1>All ${test.bank} civics questions and answers</h1>
  <p class="lead"><b>${test.version} US citizenship test.</b> For ${esc(test.filed)}.</p>
  <p class="lead">The officer asks up to ${test.asked} of these questions out loud. You pass with ${test.need} right answers. Where there are several answers, one is enough unless it says more.</p>
  <p class="lead"><span class="star">★</span> If you are 65 or older and have had your Green Card for at least 20 years, study only the ${test.senior.length} questions with a star. The officer asks 10 of them, and you pass with 6.</p>
</div><div class="qr">${qr}Try 5 questions free, no account</div></header>
<main class="cols">${topics.join("")}</main>
<footer class="end">
  <p>The questions and answers are from U.S. Citizenship and Immigration Services (USCIS), word for word. USCIS publishes them for free at uscis.gov/citizenship. Before your interview, check uscis.gov/citizenship/testupdates for answers that have changed.</p>
  <p>PassN400 is an independent study tool. It is not affiliated with or endorsed by USCIS or any government agency, and it does not give legal advice. You may print, copy and share these pages.</p>
</footer></body></html>`;
}

const footer = `<div style="width:100%;padding:0 .6in;font:9.5px sans-serif;color:#515156;display:flex;justify-content:space-between">
<span>Practice out loud: <b style="color:#0066cc">${HOST}</b> &nbsp;·&nbsp; Not affiliated with USCIS</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;

/** Letters and digits only: lines break differently on paper. */
const bare = (text: string) => text.normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "");

async function main() {
  const { chromium } = createRequire(__filename)("playwright") as Playwright;
  mkdirSync(join(ROOT, "public/pdf"), { recursive: true });
  const browser = await chromium.launch();
  for (const test of [CIVICS_2025, CIVICS_2008]) {
    const file = join(ROOT, "public", QUESTION_PDF[test.version]);
    const page = await browser.newPage();
    await page.setContent(html(test));
    await page.evaluate("document.fonts.ready.then(() => null)");
    writeFileSync(
      file,
      (await page.pdf({
        format: "Letter",
        margin: { top: "0.55in", bottom: "0.7in", left: "0.6in", right: "0.6in" },
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: "<span></span>",
        footerTemplate: footer,
        tagged: true,
        outline: true,
      })) as Uint8Array,
    );

    // Everything has to be on the paper, and no name that can change.
    const text = bare(execFileSync("pdftotext", ["-raw", file, "-"], { encoding: "utf8", maxBuffer: 1e8 }));
    let missing = 0;
    for (let n = 1; n <= test.bank; n++) {
      const { stem, answer } = byId.get(questionId(test.version, n))!;
      const changes = answer.note !== undefined && CAN_CHANGE.test(answer.note);
      for (const part of [stem, ...(changes ? [] : answer.accepted)]) {
        if (!text.includes(bare(part))) {
          missing++;
          console.error(`${test.version} question ${n} is not whole: ${part}`);
        }
      }
      if (changes && answer.accepted[0].length > 9 && text.includes(bare(answer.accepted[0]))) throw new Error(`question ${n}: ${answer.accepted[0]} is printed`);
    }
    if (missing) process.exitCode = 1;
    console.log(`${file}: ${test.bank} questions, ${missing} texts missing`);
  }
  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
