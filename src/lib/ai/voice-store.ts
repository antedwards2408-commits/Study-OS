import "server-only";

import { createHash } from "node:crypto";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

// Recordings that are the same for everybody are made once and kept in Supabase Storage, so Groq
// is paid once for each of them, whatever Vercel's cache does. A new voice gets its own folder,
// and a changed text a new name. To record everything again: empty the bucket.

const BUCKET = "officer-voice";

const pathOf = (voice: string, text: string) =>
  `${voice}/${createHash("sha256").update(text).digest("hex").slice(0, 40)}.wav`;

/** While recordings can't be kept, each one would be paid for again and again. */
const REST_MS = 10 * 60 * 1000;
let brokenUntil = 0;
/** Whether a new recording will be kept. */
export const keepsVoice = () => isAdminConfigured() && Date.now() > brokenUntil;
const broken = (message: string) => {
  brokenUntil = Date.now() + REST_MS;
  console.error("[voice] storage failed", message);
};

/** The saved recording, or null when there is none or storage doesn't answer (see `keepsVoice`). */
export async function savedVoice(voice: string, text: string): Promise<Buffer | null> {
  if (!isAdminConfigured()) return null;
  try {
    const { data, error } = await createAdminClient().storage.from(BUCKET).download(pathOf(voice, text));
    if (error) {
      // "Object not found", or "Bucket not found" before the first recording.
      if (!/not.?found/i.test(error.message)) broken(error.message);
      return null;
    }
    return data.size > 0 ? Buffer.from(await data.arrayBuffer()) : null;
  } catch (err) {
    broken(err instanceof Error ? err.name : "");
    return null;
  }
}

/** Keeps a recording. The first one makes the bucket. Never throws: it was already made. */
export async function saveVoice(voice: string, text: string, recording: Buffer): Promise<void> {
  if (!isAdminConfigured()) return;
  try {
    const { storage } = createAdminClient();
    const upload = () =>
      storage.from(BUCKET).upload(pathOf(voice, text), recording, { contentType: "audio/wav", upsert: true });
    let { error } = await upload();
    if (error && /bucket/i.test(error.message)) {
      // Private: people get the recordings from our own address.
      await storage.createBucket(BUCKET, { public: false });
      ({ error } = await upload());
    }
    if (error) broken(error.message);
  } catch (err) {
    broken(err instanceof Error ? err.name : "");
  }
}
