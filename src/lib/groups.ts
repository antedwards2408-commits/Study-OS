import "server-only";

import { randomInt } from "node:crypto";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/site";

// A group: one person pays for a number of places and shares one link. Everyone who joins gets
// their own full access (an entitlement with the group's id). Tables: 0003 and 0012.

/** No look-alikes (0/O, 1/I/L), so a code can be read out or copied from a poster. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 10;
const CODE = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);

export const newJoinCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** A code as it is stored, or null when it can't be one. */
export function readJoinCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

export type OwnGroup = { id: string; name: string; seats: number; used: number; link: string; closed: boolean; /** The payment. */ txn: string | null };

/** Groups this person paid for, newest first. Empty when there are none or before migration 0012 has run. */
export async function getOwnGroups(userId: string): Promise<OwnGroup[]> {
  if (!isAdminConfigured()) return [];
  const admin = createAdminClient();
  const owned = await admin.from("org_members").select("org_id").eq("user_id", userId).eq("role", "owner");
  if (owned.error) {
    console.error("[groups] owner lookup failed", owned.error.message);
    return [];
  }
  if (owned.data.length === 0) return [];
  const { data, error } = await admin
    .from("organizations")
    .select("id, name, seats, join_code, closed_at, external_ref")
    .in("id", owned.data.map((row) => row.org_id))
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[groups] read failed", error.message);
    return [];
  }
  return Promise.all(
    data
      .filter((org) => org.join_code)
      .map(async (org) => ({
        id: org.id,
        name: org.name,
        seats: org.seats,
        used: await usedPlaces(org.id),
        link: `${siteUrl()}/join/${org.join_code}`,
        closed: org.closed_at !== null,
        txn: org.external_ref,
      })),
  );
}

async function usedPlaces(orgId: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from("entitlements")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .or(`ends_at.is.null,ends_at.gt.${new Date().toISOString()}`);
  if (error) console.error("[groups] count failed", error.message);
  return count ?? 0;
}

/** What the page behind a join link shows. Null when the link doesn't work (any more). */
export async function getGroupByCode(raw: string): Promise<{ code: string; name: string; full: boolean } | null> {
  const code = readJoinCode(raw);
  if (!code || !isAdminConfigured()) return null;
  const { data, error } = await createAdminClient()
    .from("organizations")
    .select("id, name, seats, closed_at")
    .eq("join_code", code)
    .maybeSingle();
  if (error) console.error("[groups] code lookup failed", error.message);
  if (!data || data.closed_at !== null) return null;
  return { code, name: data.name, full: (await usedPlaces(data.id)) >= data.seats };
}
