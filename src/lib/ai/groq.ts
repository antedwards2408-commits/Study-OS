import Groq from "groq-sdk";
import { z } from "zod";
import { joinWav, speechPieces } from "./wav";

let client: Groq | null = null;

function getGroqClient(): Groq {
  if (!process.env.GROQ_API_KEY) {
    throw new AIError("AI isn't configured: GROQ_API_KEY is missing on the server.");
  }
  if (!client) {
    client = new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 1, timeout: 45_000 });
  }
  return client;
}

/**
 * Tried in order. Groq retires models and rate-limits each model separately
 * on the free tier, so falling through to the next one keeps the app working
 * when the preferred model is unavailable or exhausted.
 */
export const MODEL_CHAIN = [
  ...new Set(
    [
      process.env.GROQ_MODEL,
      "llama-3.3-70b-versatile",
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "llama-3.1-8b-instant",
    ].filter((m): m is string => Boolean(m)),
  ),
];

/** An AI failure with a message safe to show the student. */
export class AIError extends Error {}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Errors where a different model might succeed (retired, missing, rate-limited, too large, overloaded). */
function isModelSpecific(err: unknown): boolean {
  // An empty or unreadable answer.
  if (err instanceof AIError) return true;
  // Too slow, or no connection.
  if (err instanceof Groq.APIConnectionError) return true;
  if (!(err instanceof Groq.APIError)) return false;
  const status = err.status ?? 0;
  if ([404, 413, 429, 498, 500, 502, 503].includes(status)) return true;
  return status === 400 && /model|decommission|context|token|json/i.test(err.message);
}

function friendlyMessage(err: unknown): string {
  if (err instanceof Groq.AuthenticationError) {
    return "The AI service rejected the API key - check GROQ_API_KEY in your deployment settings.";
  }
  if (err instanceof Groq.RateLimitError) {
    return "The free AI tier is rate-limited right now - wait a minute and try again.";
  }
  if (err instanceof Groq.APIConnectionError) {
    return "Couldn't reach the AI service - please try again.";
  }
  return "The AI service had a problem - please try again.";
}

/** Models Groq doesn't have any more are left out for a while, so they don't slow down every request. */
const GONE_MS = 60 * 60 * 1000;
const goneSince = new Map<string, number>();
const isGone = (err: unknown) =>
  err instanceof Groq.APIError && (err.status === 404 || (err.status === 400 && /decommission/i.test(err.message)));

/** For the log. Groq's own message can quote what the AI was writing, and so what the person said. */
const describe = (err: unknown): string =>
  err instanceof Groq.APIError
    ? `${err.name} ${err.status ?? ""} ${/"code":\s*"(\w+)"/.exec(JSON.stringify(err.error ?? ""))?.[1] ?? ""}`.trim()
    : err instanceof AIError
      ? err.message
      : "unexpected error";

/** Runs `request` with one model after another until one works. Starts no new one after `patience`. */
async function firstWorking<T>(
  models: readonly string[],
  request: (model: string) => Promise<T>,
  patience = 30_000,
): Promise<T> {
  const started = Date.now();
  const present = models.filter((m) => Date.now() - (goneSince.get(m) ?? 0) > GONE_MS);
  let lastError: unknown;
  for (const model of present.length > 0 ? present : models) {
    try {
      return await request(model);
    } catch (err) {
      lastError = err;
      console.error(`[ai] ${model} failed`, describe(err));
      if (isGone(err)) goneSince.set(model, Date.now());
      if (!isModelSpecific(err) || Date.now() - started > patience) break;
    }
  }
  if (lastError instanceof AIError) throw lastError;
  throw new AIError(friendlyMessage(lastError));
}

/** Runs a chat completion, falling back through MODEL_CHAIN; returns the assistant text. */
export async function complete(messages: ChatMessage[], options?: { maxTokens?: number }): Promise<string> {
  const groq = getGroqClient();
  return firstWorking(MODEL_CHAIN, async (model) => {
    const response = await groq.chat.completions.create({
      model,
      messages,
      max_tokens: options?.maxTokens ?? 2000,
      temperature: 0.4,
    });
    const text = response.choices[0]?.message?.content?.trim();
    if (!text) throw new AIError("The AI returned an empty response - please try again.");
    return text;
  });
}

/** Somebody is waiting for the officer to speak: move on to the next model instead of waiting long. */
const LIVE = { timeout: 9_000, maxRetries: 0 };
/** Listening and answering together stay well under the 60 seconds a request may take. */
const LIVE_PATIENCE = 12_000;

/** For small jobs: quick, cheap, and it leaves the better model's allowance to the answers. */
const SMALL_FIRST = [...new Set(["openai/gpt-oss-20b", "llama-3.1-8b-instant", ...MODEL_CHAIN])];

/** Like `complete`, for an answer in JSON that has to fit `schema`. The prompt must ask for JSON. */
export async function completeJson<T>(
  messages: ChatMessage[],
  schema: z.ZodType<T>,
  /** A small job that is not worth waiting for: one that fails is left out. */
  { small = false }: { small?: boolean } = {},
): Promise<T> {
  const groq = getGroqClient();
  return firstWorking(
    small ? SMALL_FIRST : MODEL_CHAIN,
    async (model) => {
      const response = await groq.chat.completions.create(
        {
          model,
          messages,
          // Models that think first need room for that too.
          max_tokens: 1200,
          temperature: 0.3,
          response_format: { type: "json_object" },
          ...(model.startsWith("openai/gpt-oss") && { reasoning_effort: "low" as const }),
        },
        small ? { ...LIVE, timeout: 5_000 } : LIVE,
      );
      const text = response.choices[0]?.message?.content ?? "";
      try {
        return schema.parse(JSON.parse(text));
      } catch {
        throw new AIError("The AI's answer could not be read.");
      }
    },
    small ? 3_000 : LIVE_PATIENCE,
  );
}

/** The careful one first: it costs about a cent per interview, and learners have many accents. */
const SPEECH_MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"] as const;
/** Whisper's own limit: below this it isn't sure what it heard. */
const UNSURE = -1;

const transcriptSchema = z.object({
  text: z.string(),
  segments: z.array(z.object({ no_speech_prob: z.number(), avg_logprob: z.number() })).optional(),
});

const words = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Turns recorded English into text. Empty when nobody spoke. `unsure` when it is mostly a guess.
 * `hint` has words that may come up. Whisper leans towards them, so never give it the right answer.
 */
export async function transcribe(file: File, hint?: string): Promise<{ text: string; unsure: boolean }> {
  const groq = getGroqClient();
  const raw = await firstWorking(
    SPEECH_MODELS,
    (model) =>
      groq.audio.transcriptions.create(
        { model, file, language: "en", response_format: "verbose_json", temperature: 0, ...(hint && { prompt: hint }) },
        LIVE,
      ),
    LIVE_PATIENCE,
  );
  const { text, segments = [] } = transcriptSchema.parse(raw);
  // Whisper makes up words such as "Thank you." for silence, but says that it isn't sure.
  const silent = segments.length > 0 && segments.every((s) => s.no_speech_prob > 0.6 && s.avg_logprob < -0.4);
  // For noise it can also repeat the hint.
  const said = words(text);
  const echo = hint !== undefined && said.split(" ").length > 4 && words(hint).includes(said);
  if (silent || echo || !said) return { text: "", unsure: false };
  const sure = segments.length === 0 || segments.reduce((sum, s) => sum + s.avg_logprob, 0) / segments.length >= UNSURE;
  return { text: text.trim(), unsure: !sure };
}

/**
 * Reads text out loud. Groq asks the owner of the account to accept this model's terms once, see
 * docs/interview-and-help.md; until then it answers 400 model_terms_required.
 */
const VOICE_MODEL = "canopylabs/orpheus-v1-english";
/** Also autumn, diana, hannah, austin and daniel. */
const VOICE = process.env.GROQ_VOICE || "troy";
/** Changes when the recordings would sound different. */
export const VOICE_NAME = `${VOICE_MODEL.split("/")[1]}-${VOICE}`;
/** Groq takes this many characters at a time. */
const VOICE_CHARS = 200;

/** Turns text into a WAV recording. */
export async function synthesize(text: string): Promise<Buffer> {
  const groq = getGroqClient();
  // Words in brackets are stage directions to this model, and typographic quotes mean nothing to it.
  const plain = text
    .replace(/[[\]<>*_]/g, "")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"');
  const pieces = speechPieces(plain, VOICE_CHARS);
  return firstWorking([VOICE_MODEL], async (model) => {
    const files = await Promise.all(
      pieces.map(async (input) => {
        const response = await groq.audio.speech.create({ model, voice: VOICE, input, response_format: "wav" }, LIVE);
        return Buffer.from(await response.arrayBuffer());
      }),
    );
    const recording = joinWav(files);
    if (!recording) throw new AIError("The recording could not be read.");
    return recording;
  });
}
