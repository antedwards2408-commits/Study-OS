// Every text on the site has a Spanish version, with the same placeholders, and no version is left over.
// Run: npx tsx scripts/i18n-selftest.ts
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { CIVICS_2008, CIVICS_2025 } from "../src/lib/exam/civics";
import { READING_WORDS, WRITING_WORDS } from "../src/lib/exam/english-test";
import es from "../src/lib/i18n/es.json";

const SRC = join(__dirname, "../src");
const files = (readdirSync(SRC, { recursive: true }) as string[])
  // Nursing question types and the preview pages are not reachable any more.
  .filter((f) => /\.tsx?$/.test(f) && !/preview|items\/(bowtie|matrix|drag-drop|highlight|sata|mcq)|case-study/.test(f))
  .map((f) => join(SRC, f));

/** Properties that hold texts, in files that translate. */
const TEXT = /^(title|label|shortLabel|body|detail|term|hint|word|text|q|a|name|lead|domain|message|error|feedback|upgrade)$/;
/** English on purpose: what the officer says, the test itself, names and emails. */
const ENGLISH =
  /lib\/(interview\/(script|lines)|exam\/(english-test|short-answer|spanish|local-answers|engine)|gov|ai\/(tutor|officer|tutor-context|wav|groq))|app\/api|global-error/;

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
  for (const text of [test.name, ...test.topics.flatMap((t) => [t.name, t.domain])]) wanted.set(text, "civics.ts");
for (const { name } of [...READING_WORDS, ...WRITING_WORDS]) wanted.set(name, "english-test.ts");

const dict: Record<string, string> = es;
const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
const problems: string[] = [];
for (const [text, where] of wanted) if (!(text in dict)) problems.push(`no Spanish: ${JSON.stringify(text)} (${where})`);
for (const [text, spanish] of Object.entries(dict)) {
  if (names(text) !== names(spanish)) problems.push(`placeholders differ: ${JSON.stringify(text)}`);
  if (/^\s/.test(text) !== /^\s/.test(spanish) || /\s$/.test(text) !== /\s$/.test(spanish)) problems.push(`spaces differ: ${JSON.stringify(text)}`);
  if (!wanted.has(text) && !literals.has(text)) problems.push(`not used any more: ${JSON.stringify(text)}`);
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  console.error(`${problems.length} problems`);
  process.exit(1);
}
console.log(`All checks passed: ${Object.keys(dict).length} texts.`);
