import "server-only";

import { parseGovernors, parseRepresentatives, parseSenators, type Officials } from "./parse";

// Who is in office now, from the lists the Senate, the House and the National Governors
// Association keep. Looked up once a day and shared by everyone, so the names follow elections
// without anyone editing this app.

export const SOURCES = {
  senate: "https://www.senate.gov/general/contact_information/senators_cfm.xml",
  house: "https://clerk.house.gov/xml/lists/MemberData.xml",
  governors: "https://www.nga.org/governors/",
} as const;

const DAY = 24 * 60 * 60;
const TIMEOUT_MS = 5000;
/** A site that failed is left alone for a while, so it doesn't hold up every answer. */
const RETRY_MS = 5 * 60 * 1000;
const failedAt = new Map<string, number>();

/** One list, or null when the site doesn't answer or changed its page. */
async function load<T>(
  url: string,
  parse: (text: string) => Map<string, T>,
  atLeast: number,
): Promise<Map<string, T> | null> {
  if (Date.now() - (failedAt.get(url) ?? 0) < RETRY_MS) return null;
  try {
    const res = await fetch(url, {
      next: { revalidate: DAY },
      headers: { "User-Agent": "Mozilla/5.0 (compatible; PassN400)" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const list = parse(await res.text());
    // A page that lost most of its entries was read wrong. Showing nothing beats a wrong name.
    if (list.size < atLeast) throw new Error(`only ${list.size} entries`);
    return list;
  } catch (err) {
    failedAt.set(url, Date.now());
    console.error(`[officials] ${url}:`, err instanceof Error ? err.message : err);
    return null;
  }
}

export type StateOfficials = { [K in keyof Officials]: Officials[K] | null };

const LISTS = {
  senators: () => load(SOURCES.senate, parseSenators, 45),
  representative: () => load(SOURCES.house, parseRepresentatives, 45),
  governor: () => load(SOURCES.governors, parseGovernors, 45),
};

/** Null for a list that can't be read right now: send people to the official site instead. */
export async function getOfficials(state: string, only?: keyof typeof LISTS | "capital"): Promise<StateOfficials> {
  const [senators, representatives, governors] = await Promise.all([
    !only || only === "senators" ? LISTS.senators() : null,
    !only || only === "representative" ? LISTS.representative() : null,
    !only || only === "governor" ? LISTS.governor() : null,
  ]);
  return {
    senators: senators ? (senators.get(state) ?? []) : null,
    representatives: representatives ? (representatives.get(state) ?? []) : null,
    governor: governors?.get(state) ?? null,
  };
}
