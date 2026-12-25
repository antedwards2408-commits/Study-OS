import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import type { Line } from "@/lib/interview/lines";
import { synthesize } from "./groq";

// The officer's voice. Without it, or when Groq is busy, the browser reads the words itself.

/** A signed line can be fetched for this long; the browser asks for it right away. */
const VALID_MS = 2 * 60 * 1000;

function signatureOf(text: string, userId: string, expires: number): string | null {
  const secret = process.env.GROQ_API_KEY;
  return secret ? createHmac("sha256", secret).update(`voice:${userId}:${expires}:${text}`).digest("base64url") : null;
}

/** Marks a line that the AI wrote, for one learner, so nobody can have other texts read out on our account. */
export function signLine(text: string, userId: string): Line {
  const expires = Date.now() + VALID_MS;
  const signature = signatureOf(text, userId, expires);
  return signature ? { text, signature: `${expires}.${signature}` } : { text };
}

export function isSigned(text: string, userId: string, token: string): boolean {
  const [expires, given = ""] = token.split(".");
  if (!(Number(expires) > Date.now())) return false;
  const expected = signatureOf(text, userId, Number(expires));
  if (!expected) return false;
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Recordings of the script made by this server, newest last. Never of what the AI wrote for someone. */
const kept = new Map<string, Buffer>();
const KEEP = 60;

/** The words as a WAV recording. Throws an AIError when the voice isn't available. */
export async function officerVoice(text: string, { keep }: { keep: boolean }): Promise<Buffer> {
  const known = kept.get(text);
  if (known) return known;
  const recording = await synthesize(text);
  if (keep) {
    if (kept.size >= KEEP) kept.delete(kept.keys().next().value!);
    kept.set(text, recording);
  }
  return recording;
}
