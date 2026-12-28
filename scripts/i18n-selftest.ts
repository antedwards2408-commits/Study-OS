// Every text on the site is translated, with the same placeholders, and no translation is left over.
// Give language codes to check only those.
// Run: npx tsx scripts/i18n-selftest.ts
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { CIVICS_2008, CIVICS_2025 } from "../src/lib/exam/civics";
import { READING_WORDS, WRITING_WORDS } from "../src/lib/exam/english-test";
import { WORD_DECKS } from "../src/lib/exam/words";
import { LANGS } from "../src/lib/i18n/languages";

const SRC = join(__dirname, "../src");
const files = (readdirSync(SRC, { recursive: true }) as string[])
  // Nursing question types and the preview pages are not reachable any more. DualGiven is in English only.
  .filter((f) => /\.tsx?$/.test(f) && !/dualgiven|preview|i18n\/languages|items\/(bowtie|matrix|drag-drop|highlight|sata|mcq)|case-study/.test(f))
  .map((f) => join(SRC, f));

/** Properties that hold texts, in files that translate. */
const TEXT = /^(title|label|shortLabel|body|detail|term|hint|word|text|q|a|name|lead|domain|message|error|feedback|upgrade|when)$/;
/** English on purpose: what the officer says, the test itself, names and emails. */
const ENGLISH =
  /lib\/(interview\/(script|lines)|exam\/(words|english-test|short-answer|local-answers|engine)|gov|ai\/(tutor|officer|tutor-context|wav|groq))|app\/api|global-error/;

const wanted = new Map<string, string>();
const literals = new Set<string>();

for (const file of files) {
  const source = readFileSync(file, "utf8");
  const root = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const place = (node: ts.Node) =>
    `${file.slice(SRC.length + 1)}:${root.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  const want = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node)) {
      if (/[A-Za-z]{2}/.test(node.text)) wanted.set(node.text, place(node));
    } else if (ts.isConditionalExpression(node)) {
      want(node.whenTrue);
      want(node.whenFalse);
    } else if (ts.isParenthesizedExpression(node)) want(node.expression);
    else if (ts.isBinaryExpression(node)) want(node.right);
    else if (ts.isArrayLiteralExpression(node) && node.elements[0]) want(node.elements[0]);
  };
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node)) literals.add(node.text);
    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText();
      if (/^(t|t\.rich|pageMeta|\(await getT\(\)\))$/.test(callee)) node.arguments.forEach((a, i) => (i === 0 || callee === "pageMeta") && want(a));
      if (callee === "fail" && /lib\/actions/.test(file) && node.arguments[0]) want(node.arguments[0]);
      if (/^(setError|onError)$/.test(callee) && node.arguments[0]) want(node.arguments[0]);
    }
    if (ts.isNewExpression(node) && node.expression.getText() === "AIError" && node.arguments?.[0]) want(node.arguments[0]);
    if (ts.isNewExpression(node) && node.expression.getText() === "ApiError")
      // The ones that start in lower case are for programmers: no button on the site causes them.
      node.arguments?.forEach((a) => !/^"[a-z]/.test(a.getText()) && want(a));
    // function friendlyMessage(…): string { return "…" }
    if (ts.isReturnStatement(node) && node.expression && /^["'`][A-Z].* .*\.["'`]$/.test(node.expression.getText()) && !/lib\/(interview|ai\/(tutor|officer))/.test(file)) want(node.expression);
    if (ts.isPropertyAssignment(node) && TEXT.test(node.name.getText()) && !ENGLISH.test(file)) {
      const value = ts.isStringLiteralLike(node.initializer) ? node.initializer.text : " ";
      if (/^[A-Z0-9]|[ .]/.test(value)) want(node.initializer);
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "soon" && node.initializer && ts.isStringLiteral(node.initializer)) want(node.initializer);
    // <Choice name="…" detail="…" />
    if (ts.isJsxAttribute(node) && /^(name|detail)$/.test(node.name.getText()) && node.initializer && ts.isStringLiteral(node.initializer) && /^[A-Z]/.test(node.initializer.text)) want(node.initializer);
    // choices: ["…", "…"], and lists of [text, numbers]
    if (ts.isPropertyAssignment(node) && node.name.getText() === "choices" && ts.isArrayLiteralExpression(node.initializer)) node.initializer.elements.forEach(want);
    if (ts.isVariableDeclaration(node) && node.name.getText() === "YES_NO" && node.initializer && ts.isAsExpression(node.initializer) && ts.isArrayLiteralExpression(node.initializer.expression)) node.initializer.expression.elements.forEach(want);
    if (ts.isPropertyAssignment(node) && /^(free|paid)$/.test(node.name.getText()) && ts.isArrayLiteralExpression(node.initializer)) want(node.initializer);
    if (ts.isVariableDeclaration(node) && node.type?.getText() === "Text[]" && node.initializer && ts.isArrayLiteralExpression(node.initializer)) node.initializer.elements.forEach(want);
    if (ts.isVariableDeclaration(node) && node.name.getText() === "failed" && /lib\/actions/.test(file) && node.initializer) want(node.initializer);
    // const NAMES: Record<Kind, string> = { … }
    if (ts.isVariableDeclaration(node) && /Record<.*, string>$/.test(node.type?.getText() ?? "") && !ENGLISH.test(file))
      if (node.initializer && ts.isObjectLiteralExpression(node.initializer))
        for (const p of node.initializer.properties)
          if (ts.isPropertyAssignment(p) && ts.isStringLiteralLike(p.initializer) && /^[A-Z]/.test(p.initializer.text) && !/^[A-Z][a-z]+[A-Z]|-|^[A-Z_]+$/.test(p.initializer.text)) want(p.initializer);
    ts.forEachChild(node, visit);
  };
  visit(root);
}

for (const test of [CIVICS_2025, CIVICS_2008])
  for (const text of [test.name, test.filed, ...test.topics.flatMap((t) => [t.name, t.domain])]) wanted.set(text, "civics.ts");
for (const { name } of [...READING_WORDS, ...WRITING_WORDS]) wanted.set(name, "english-test.ts");

for (const deck of WORD_DECKS) for (const text of [deck.name, ...deck.cards.map((c) => c.meaning)]) wanted.set(text, "words.ts");

const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
const problems: string[] = [];
const asked = process.argv.slice(2);
for (const lang of LANGS.filter((l) => l !== "en" && (asked.length === 0 || asked.includes(l)))) {
  const dict = JSON.parse(readFileSync(join(SRC, `lib/i18n/${lang}.json`), "utf8")) as Record<string, string>;
  const wrong = (what: string, text: string, where = "") => problems.push(`${lang}: ${what}: ${JSON.stringify(text)}${where}`);
  for (const [text, where] of wanted) if (!(text in dict)) wrong("no translation", text, ` (${where})`);
  for (const [text, translated] of Object.entries(dict)) {
    if (!translated.trim()) wrong("empty", text);
    if (names(text) !== names(translated)) wrong("placeholders differ", text);
    if (/^\s/.test(text) !== /^\s/.test(translated) || /\s$/.test(text) !== /\s$/.test(translated)) wrong("spaces differ", text);
    if (!wanted.has(text) && !literals.has(text)) wrong("not used any more", text);
  }
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(`${problems.length} problems`);
  process.exit(1);
}
console.log(`All checks passed: ${wanted.size} texts.`);
