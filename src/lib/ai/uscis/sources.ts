import type { Passage } from "./search";

// The official pages under a tutor's answer. They are saved with the answer as plain lines:
// a label, then "- name" and the address of each page. Pure, also for the browser.

const MAX_PAGES = 3;
/** "[1]", "[1, 3]", and the way some models write it: "【1†L4】". */
const MARK = /[ \t]*[[【]\s*(\d+(?:\s*[,;]\s*\d+)*)\s*(?:†[^\]】]*)?[\]】]/g;
const BLOCK = /\n\n([^\n]+)\n((?:- [^\n]+\nhttps:\/\/www\.uscis\.gov\/\S+(?:\n|$))+)$/;

/**
 * Takes the numbers out of the AI's answer and puts the pages they stand for under it. The names and
 * addresses come from the library, so the AI can't make one up.
 */
export function withSources(answer: string, passages: readonly Passage[], label: string): string {
  const text = splitSources(answer).text;
  const pages = new Map<string, string>();
  for (const [, numbers] of text.matchAll(MARK)) {
    for (const n of numbers.split(/\D+/)) {
      const page = passages[Number(n) - 1]?.source;
      if (page && pages.size < MAX_PAGES) pages.set(page.url, page.name);
    }
  }
  const clean = passages.length > 0 ? text.replace(MARK, "").trim() : text;
  if (pages.size === 0) return clean;
  return `${clean}\n\n${label}\n${[...pages].map(([url, name]) => `- ${name}\n${url}`).join("\n")}`;
}

/** A saved answer, taken apart again. */
export function splitSources(content: string): { text: string; label: string; pages: { name: string; url: string }[] } {
  const block = BLOCK.exec(content);
  if (!block) return { text: content.trim(), label: "", pages: [] };
  return {
    text: content.slice(0, block.index).trim(),
    label: block[1],
    pages: [...block[2].matchAll(/- ([^\n]+)\n(\S+)/g)].map(([, name, url]) => ({ name, url })),
  };
}
