import { HOME_STATES } from "./states";

// Reads the official lists of people in office. Pure: text in, names out, tested without network.

export type Person = {
  name: string;
  /** The part of the name that is enough on the test. */
  last: string;
};
export type Representative = Person & { district: string };

export type Officials = {
  senators: Person[];
  /** One seat per district. The name is empty while the seat is. */
  representatives: Representative[];
  governor: Person | null;
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "’",
  lsquo: "‘",
};
const decode = (text: string) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, " ")
    .trim();

const field = (block: string, tag: string) =>
  decode(new RegExp(`<${tag}(?:\\s[^>]*)?>([^<]*)</${tag}>`).exec(block)?.[1] ?? "");
const members = (xml: string) => xml.match(/<member>[\s\S]*?<\/member>/g) ?? [];

/** https://www.senate.gov/general/contact_information/senators_cfm.xml, by state code. */
export function parseSenators(xml: string): Map<string, Person[]> {
  const out = new Map<string, Person[]>();
  for (const block of members(xml)) {
    const last = field(block, "last_name");
    const state = field(block, "state");
    if (!last || !state) continue;
    // "Angus S., Jr." belongs around the last name: Angus S. King, Jr.
    const [, first, suffix] = /^(.*?)(,\s*(?:Jr\.?|Sr\.?|I{2,3}|IV))?$/.exec(field(block, "first_name")) ?? [];
    out.set(state, [...(out.get(state) ?? []), { name: `${first} ${last}${suffix ?? ""}`.trim(), last }]);
  }
  return out;
}

/** https://clerk.house.gov/xml/lists/MemberData.xml, by state code. */
export function parseRepresentatives(xml: string): Map<string, Representative[]> {
  const out = new Map<string, Representative[]>();
  for (const block of members(xml)) {
    const state = field(block, "statedistrict").slice(0, 2);
    const name = field(block, "official-name");
    if (!state) continue;
    const person = { name, last: field(block, "lastname") || name, district: field(block, "district") };
    out.set(state, [...(out.get(state) ?? []), person]);
  }
  return out;
}

const SUFFIX = /,?\s+(jr|sr|ii|iii|iv)\.?$/i;

/** https://www.nga.org/governors/ (National Governors Association), by state code. */
export function parseGovernors(html: string): Map<string, Person> {
  const byName = new Map(HOME_STATES.map((s) => [s.name.replace(/^U\.S\. /, ""), s.code]));
  const out = new Map<string, Person>();
  for (const [, state, title] of html.matchAll(/<small class="state">([^<]+)<\/small>\s*([^<]+)</g)) {
    const code = byName.get(decode(state));
    const name = decode(title).replace(/^Gov(ernor|\.)\s+/i, "");
    if (!code || !name || out.has(code)) continue;
    out.set(code, { name, last: name.replace(SUFFIX, "").split(" ").at(-1) ?? name });
  }
  return out;
}
