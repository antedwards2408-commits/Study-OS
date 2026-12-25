import "server-only";

import { z } from "zod";
import { AIError, transcribe } from "@/lib/ai/groq";
import { AILimitError, takeAiUse } from "@/lib/ai/limit";
import { officerReply, type Turn, type Verdict } from "@/lib/ai/officer";
import { signLine } from "@/lib/ai/voice";
import { getPaidWindow } from "@/lib/billing/access";
import { READING, checkReading } from "@/lib/exam/english-test";
import { withLocalAnswer } from "@/lib/exam/local-answers";
import { getLiveQuestion } from "@/lib/exam/queries";
import { ApiError, acceptAnswer, answerItem, loadSession, type AuthedContext } from "@/lib/exam/session-service";
import { countMatches } from "@/lib/exam/short-answer";
import { line, questionLine, type Line } from "./lines";
import {
  OATH,
  PHRASES,
  asksForHelp,
  asksToRepeat,
  givesUp,
  isPlainYesNo,
  refuses,
  speakingQuestion,
  withoutQuestion,
} from "./script";
import { REPEATS, type TurnResult } from "./state";
import { LANGUAGES } from "@/lib/i18n/languages";
import { getLang, getT } from "@/lib/i18n/server";

// One answer in the mock interview: listen, judge, reply. Nothing said here is stored or logged,
// except civics answers, which are saved like those of any practice session.

/** Vercel takes 4.5 MB per request; a minute of speech is about 0.5 to 1 MB. */
const MAX_AUDIO = 4 * 1024 * 1024;
const MAX_TEXT = 500;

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
});

export type TurnReply =
  /** Nobody spoke. Nothing changes. */
  | { type: "silent" }
  | { type: "again"; heard: string; reply: Line[] }
  | { type: "answered"; reply: Line[]; turn: TurnResult };

const { goOn: GO_ON, thanks: THANKS } = PHRASES;
const sayAgain = (question: string) => `${PHRASES.sayAgain} ${question}`;
const repeat = (question: string) => `${PHRASES.ofCourse} ${question}`;

/** What the officer says, cut into lines that have a recording. Only the AI's own words need a new one. */
function spoken(ctx: AuthedContext, reply: string, question: Line): Line[] {
  const before = [PHRASES.sayAgain, PHRASES.ofCourse].find((p) => reply === `${p} ${question.text}`);
  if (before) return [line(before), question];
  const known = line(reply);
  return [known.id ? known : signLine(reply, ctx.user.id)];
}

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
  const { stage, item, repeated, sessionId, text, skip } = parsed.data;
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
    heard = await listen(audio, countAi);
    if (!heard) return { type: "silent" };
  }
  if (!skip && !heard) throw new ApiError(400, "Invalid request");

  if (stage === "reading") return read(item, heard);
  if (stage === "speaking") return speaking(ctx, item, heard, repeated, countAi);
  if (!sessionId) throw new ApiError(400, "Invalid request");
  return civics(ctx, sessionId, item, heard, repeated, countAi);
}

async function listen(audio: File, countAi: () => Promise<void>): Promise<string> {
  const type = audio.type.split(";")[0].trim().toLowerCase();
  const extension = FILE_TYPES[type];
  if (!extension) throw new ApiError(415, "We can't use recordings from this browser. Type your answer instead.");
  if (audio.size > MAX_AUDIO) throw new ApiError(413, "That recording is too long. Try a shorter answer.");
  try {
    await countAi();
    return (await transcribe(new File([audio], `answer.${extension}`, { type }))).slice(0, MAX_TEXT);
  } catch (err) {
    if (err instanceof AILimitError) throw new ApiError(429, `${err.message} ${(await getT())("You can still type your answers.")}`);
    if (!(err instanceof AIError)) console.error("[interview] listening failed", err instanceof Error ? err.name : "");
    throw new ApiError(503, "We couldn't listen just now. Try again, or type your answer.");
  }
}

async function read(sentence: string, heard: string): Promise<TurnReply> {
  if (!READING.includes(sentence)) throw new ApiError(400, "Unknown sentence");
  const { passed, missing } = checkReading(sentence, heard);
  return {
    type: "answered",
    reply: [line(passed ? PHRASES.good : THANKS)],
    turn: {
      part: "reading",
      question: sentence,
      heard,
      passed,
      feedback: passed ? "You said every important word." : `${(await getT())("Missing or different:")} ${missing.join(", ")}.`,
    },
  };
}

type Judged = { verdict: Verdict; reply: string; feedback?: string; unchecked?: boolean };

/** Asks the AI officer. Null when it isn't available, so the interview can go on without it. */
async function judge(turn: Turn, countAi: () => Promise<void>): Promise<Judged | null> {
  try {
    await countAi();
    return await officerReply({ ...turn, feedback_language: LANGUAGES[await getLang()].english });
  } catch (err) {
    // Only the kind of error: the message could repeat what was said.
    console.error("[interview] officer failed", err instanceof AIError ? err.message : "unexpected error");
    return null;
  }
}

/** After a few repeats an officer goes on. */
const settle = (j: Judged, repeated: number): Judged =>
  j.verdict === "again" && repeated >= REPEATS
    ? { verdict: "bad", reply: GO_ON, feedback: "Practice a short, clear answer to this one." }
    : j;

async function speaking(
  ctx: AuthedContext,
  id: string,
  heard: string,
  repeated: number,
  countAi: () => Promise<void>,
): Promise<TurnReply> {
  const question = speakingQuestion(id);
  if (!question) throw new ApiError(400, "Unknown question");
  const { meaning } = question;

  let judged: Judged;
  if (!heard) judged = { verdict: "bad", reply: GO_ON };
  else if (asksToRepeat(heard)) judged = { verdict: "again", reply: repeat(question.text) };
  else if (id === OATH && !asksForHelp(heard) && refuses(heard))
    judged = {
      verdict: "bad",
      reply: GO_ON,
      feedback: "On the real interview the officer can only go on after you swear or affirm.",
    };
  else if (meaning && givesUp(heard)) judged = { verdict: "bad", reply: GO_ON };
  else if (question.yesNo && !asksForHelp(heard) && isPlainYesNo(heard))
    judged = { verdict: "good", reply: id === OATH ? PHRASES.seated : THANKS, feedback: "A clear, short answer." };
  else {
    const stage = meaning ? "word" : "about_you";
    judged =
      (await judge({ stage, question: question.text, heard, repeated, official_meaning: meaning }, countAi)) ??
      (asksForHelp(heard)
        ? { verdict: "again", reply: sayAgain(question.text) }
        : meaning && countMatches([meaning], [heard]) > 0
          ? { verdict: "good", reply: THANKS }
          : { verdict: "good", reply: THANKS, unchecked: true });
  }

  // An officer never gives the meaning away.
  if (meaning && judged.verdict === "again") judged = { ...judged, reply: sayAgain(question.text) };
  if (meaning && judged.verdict === "bad" && countMatches([meaning], [judged.reply]) > 0) judged.reply = GO_ON;
  const { verdict, feedback, unchecked, ...settled } = settle(judged, repeated);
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
  const found = await getLiveQuestion(ctx.trusted, questionId);
  const question = found && (await withLocalAnswer(found));
  if (question?.type !== "short_answer") throw new ApiError(404, "Question not found");
  const { accepted } = question.answer;
  const { need } = question.options;
  const matches = (said: string) => countMatches(accepted, [said]);

  // The question alone can match an official answer: "What war did the Americans fight to win independence".
  const answer = withoutQuestion(question.stem, heard);

  let judged: Judged;
  if (!heard || givesUp(heard)) judged = { verdict: "bad", reply: GO_ON };
  else if (asksToRepeat(heard)) judged = { verdict: "again", reply: repeat(question.stem) };
  else if (matches(answer) >= need) judged = { verdict: "good", reply: PHRASES.correct };
  else {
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
  const reply = spoken(ctx, !passed && matches(settled.reply) > 0 ? GO_ON : settled.reply, asked);

  const saved = passed ? heard : answer;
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
