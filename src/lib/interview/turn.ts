import "server-only";

import { z } from "zod";
import { AIError, transcribe } from "@/lib/ai/groq";
import { AILimitError, takeAiUse } from "@/lib/ai/limit";
import { officerReply, type OfficerReply, type Turn } from "@/lib/ai/officer";
import { signLine } from "@/lib/ai/voice";
import { getPaidWindow } from "@/lib/billing/access";
import { READING } from "@/lib/exam/english-test";
import { withLocalAnswer } from "@/lib/exam/local-answers";
import { getLiveQuestion } from "@/lib/exam/queries";
import { ApiError, acceptAnswer, answerItem, loadSession, type AuthedContext } from "@/lib/exam/session-service";
import { countMatches } from "@/lib/exam/short-answer";
import {
  civicsAnswer,
  civicsMatches,
  different,
  knownReply,
  plainSpeaking,
  quickCivics,
  quickSpeaking,
  readingTurn,
  sayAgain,
  settle,
  type TurnReply,
} from "./judge";
import { line, questionLine, type Line } from "./lines";
import { HARD_WORDS, PHRASES, asksForHelp, speakingQuestion } from "./script";
import { LANGUAGES } from "@/lib/i18n/languages";
import { getLang, getT } from "@/lib/i18n/server";

// One answer in the mock interview: listen, judge, reply. Nothing said here is stored or logged,
// except civics answers, which are saved like those of any practice session.

/** Vercel takes 4.5 MB per request; a minute of speech is about 0.5 to 1 MB. */
const MAX_AUDIO = 4 * 1024 * 1024;
const MAX_TEXT = 500;
const MAX_FORM = 200;

/** What browsers record (Chrome and Firefox: webm or ogg, Safari: mp4) and the file name Whisper needs. */
const FILE_TYPES: Record<string, string> = {
  "audio/webm": "webm",
  "video/webm": "webm",
  "audio/mp4": "mp4",
  "video/mp4": "mp4",
  "audio/x-m4a": "m4a",
  "audio/aac": "m4a",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
};

const fields = z.object({
  stage: z.enum(["speaking", "reading", "civics"]),
  /** Id of the question, or the sentence to read. */
  item: z.string().min(1).max(200),
  repeated: z.coerce.number().int().min(0).max(10),
  sessionId: z.guid().optional(),
  text: z.string().trim().min(1).max(MAX_TEXT).optional(),
  skip: z.literal("1").optional(),
  /** Their last try was unclear: take this one as it is, so nobody gets stuck. */
  insist: z.literal("1").optional(),
  /** What the learner's own form says about this question. Used for this answer, then forgotten. */
  form: z.string().trim().min(1).max(MAX_FORM).optional(),
});

const { goOn: GO_ON, thanks: THANKS } = PHRASES;

export type { TurnReply };

/** What the officer says. Only the AI's own words need a new recording. */
const spoken = (ctx: AuthedContext, reply: string, question: Line): Line[] =>
  knownReply(reply, question) ?? [signLine(reply, ctx.user.id)];

export async function interviewTurn(ctx: AuthedContext, request: Request): Promise<TurnReply> {
  if (Number(request.headers.get("content-length")) > MAX_AUDIO + 10_000) {
    throw new ApiError(413, "That recording is too long. Try a shorter answer.");
  }
  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  const parsed = fields.safeParse(
    Object.fromEntries([...(form ?? [])].filter(([, value]) => typeof value === "string")),
  );
  if (!parsed.success) throw new ApiError(400, "Invalid request");
  const { stage, item, repeated, sessionId, text, skip, insist, form: ownForm } = parsed.data;
  if (!(await getPaidWindow(ctx.supabase, ctx.user.id)).isPaid) {
    throw new ApiError(402, "The mock interview comes with full access.");
  }

  // One AI use per answer, for listening and judging together.
  let counted = false;
  const countAi = async () => {
    if (!counted) await takeAiUse(ctx.supabase);
    counted = true;
  };

  let heard = text ?? "";
  if (!skip && audio instanceof File) {
    // Reading gets no hint: it could hide the words that were read wrong.
    const { text: said, unsure } = await listen(audio, countAi, stage === "reading" ? undefined : HARD_WORDS);
    if (!said) return { type: "silent" };
    if (unsure && !insist) return { type: "silent", unclear: true };
    heard = said;
  }
  if (!skip && !heard) throw new ApiError(400, "Invalid request");

  if (stage === "reading") return read(item, heard);
  if (stage === "speaking") return speaking(ctx, item, heard, repeated, ownForm, countAi);
  if (!sessionId) throw new ApiError(400, "Invalid request");
  return civics(ctx, sessionId, item, heard, repeated, countAi);
}

async function listen(audio: File, countAi: () => Promise<void>, hint?: string) {
  const type = audio.type.split(";")[0].trim().toLowerCase();
  const extension = FILE_TYPES[type];
  if (!extension) throw new ApiError(415, "We can't use recordings from this browser. Type your answer instead.");
  if (audio.size > MAX_AUDIO) throw new ApiError(413, "That recording is too long. Try a shorter answer.");
  try {
    await countAi();
    const { text, unsure } = await transcribe(new File([audio], `answer.${extension}`, { type }), hint);
    return { text: text.slice(0, MAX_TEXT), unsure };
  } catch (err) {
    if (err instanceof AILimitError) throw new ApiError(429, `${err.message} ${(await getT())("You can still type your answers.")}`);
    if (!(err instanceof AIError)) console.error("[interview] listening failed", err instanceof Error ? err.name : "");
    throw new ApiError(503, "We couldn't listen just now. Try again, or type your answer.");
  }
}

async function read(sentence: string, heard: string): Promise<TurnReply> {
  if (!READING.includes(sentence)) throw new ApiError(400, "Unknown sentence");
  return readingTurn(sentence, heard, (await getT())("Missing or different:"));
}

/** Asks the AI officer. Null when it isn't available, so the interview can go on without it. */
async function judge(turn: Turn, countAi: () => Promise<void>): Promise<OfficerReply | null> {
  try {
    await countAi();
    return await officerReply({ ...turn, feedback_language: LANGUAGES[await getLang()].english });
  } catch (err) {
    // Only the kind of error: the message could repeat what was said.
    console.error("[interview] officer failed", err instanceof AIError ? err.message : "unexpected error");
    return null;
  }
}

async function speaking(
  ctx: AuthedContext,
  id: string,
  heard: string,
  repeated: number,
  form: string | undefined,
  countAi: () => Promise<void>,
): Promise<TurnReply> {
  const question = speakingQuestion(id);
  if (!question) throw new ApiError(400, "Unknown question");
  const { meaning } = question;

  let judged = quickSpeaking(question, heard, repeated, form);
  if (!judged) {
    const reply = await judge(
      {
        stage: meaning ? "word" : "about_you",
        question: question.text,
        heard,
        repeated,
        official_meaning: meaning,
        ...(form && { form_answer: form, today: new Date().toISOString().slice(0, 10) }),
      },
      countAi,
    );
    judged =
      form && reply?.matches_form === false && reply.verdict !== "again"
        ? different(question.text, repeated)
        : (reply ?? plainSpeaking(question, heard));
  }

  // An officer never gives the meaning away.
  if (meaning && judged.verdict === "again") judged = { ...judged, reply: sayAgain(question.text) };
  if (meaning && judged.verdict === "bad" && countMatches([meaning], [judged.reply]) > 0) judged.reply = GO_ON;
  const { verdict, feedback, unchecked, mismatch, ...settled } = settle(judged, repeated);
  const reply = spoken(ctx, settled.reply, line(question.text));
  if (verdict === "again") return { type: "again", heard, reply };
  return {
    type: "answered",
    reply,
    turn: {
      part: "speaking",
      question: question.text,
      heard,
      passed: verdict === "good",
      feedback,
      unchecked,
      mismatch,
      ...(meaning && { official: { accepted: [meaning], need: 1 } }),
    },
  };
}

async function civics(
  ctx: AuthedContext,
  sessionId: string,
  questionId: string,
  heard: string,
  repeated: number,
  countAi: () => Promise<void>,
): Promise<TurnReply> {
  const { state } = await loadSession(ctx, sessionId);
  if (state.currentItemId !== questionId) throw new ApiError(409, "Question already answered");
  const found = await getLiveQuestion(questionId);
  const question = found && (await withLocalAnswer(found));
  if (question?.type !== "short_answer") throw new ApiError(404, "Question not found");
  const { accepted } = question.answer;
  const { need } = question.options;
  const civic = { stem: question.stem, accepted, need };

  let judged = quickCivics(civic, heard);
  if (!judged) {
    const verdict = await judge(
      { stage: "civics", question: question.stem, heard, repeated, official_answers: accepted, needed: need },
      countAi,
    );
    if (verdict?.verdict === "again" || (!verdict && asksForHelp(heard)))
      judged = { verdict: "again", reply: sayAgain(question.stem) };
    else
      judged = verdict ?? {
        verdict: "bad",
        reply: THANKS,
        feedback:
          "Only compared with the official list, because the AI was not available. If you meant the same, count it.",
      };
  }

  const settled = settle(judged, repeated);
  const asked = questionLine(questionId, question.stem);
  if (settled.verdict === "again") return { type: "again", heard, reply: spoken(ctx, settled.reply, asked) };
  const passed = settled.verdict === "good";
  // An officer never gives the answer away.
  const reply = spoken(ctx, !passed && civicsMatches(civic, settled.reply) > 0 ? GO_ON : settled.reply, asked);

  const saved = passed ? heard : civicsAnswer(civic, heard);
  const { correct } = await answerItem(ctx, sessionId, {
    questionId,
    response: { type: "short_answer", answers: saved ? [saved] : [] },
  });
  // Right in other words: the AI matched it to an official answer.
  if (passed && !correct) await acceptAnswer(ctx, sessionId, questionId);
  return {
    type: "answered",
    reply,
    turn: {
      part: "civics",
      question: question.stem,
      heard: saved,
      passed,
      feedback: settled.feedback,
      official: { ...question.answer, need },
      questionId,
    },
  };
}
