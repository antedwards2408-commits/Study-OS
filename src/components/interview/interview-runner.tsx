"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, X } from "lucide-react";
import { WritingTask } from "@/components/english/tasks";
import { exitClass } from "@/components/exam/session-chrome";
import { unlockVoice } from "@/components/exam/speech";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { civicsSoFar } from "@/lib/actions/interview";
import { testByVersion, type CivicsVersion } from "@/lib/exam/civics";
import { GREETING, speakingQuestion } from "@/lib/interview/script";
import { PART_NAMES } from "@/lib/interview/scores";
import {
  TOTAL,
  asked,
  forStorage,
  partLength,
  startState,
  step,
  type InterviewEvent,
  type InterviewPlan,
  type InterviewState,
} from "@/lib/interview/state";
import type { TurnReply } from "@/lib/interview/turn";
import type { DeliverableQuestion } from "@/types/exam";
import { AnswerPanel } from "./answer-panel";
import { MuteButton, OfficerLine } from "./officer";
import { useRecorder } from "./recorder";
import { Scorecard } from "./scorecard";

/** Changes when the saved shape does, so an interview from before an update is not opened. */
const VERSION = 2;
const noSubscription = () => () => {};

function readSaved(raw: string | null): InterviewState | null {
  try {
    const { v, state } = raw ? (JSON.parse(raw) as { v?: number; state?: InterviewState }) : {};
    return v === VERSION && state && state.phase !== "done" ? state : null;
  } catch {
    return null;
  }
}

/** The whole interview, one question at a time. Nothing about the learner's application is kept. */
export function InterviewRunner({ plan, storageKey }: { plan: InterviewPlan; storageKey: string }) {
  const [active, setActive] = useState<InterviewState | null>(null);
  const [test, setTest] = useState<CivicsVersion>(plan.test);
  const raw = useSyncExternalStore(
    noSubscription,
    () => {
      try {
        return sessionStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [startOver, setStartOver] = useState(false);
  const found = useMemo(() => readSaved(raw), [raw]);
  const saved = startOver ? null : found;

  if (active) return <Interview initial={active} storageKey={storageKey} />;

  function begin(state: InterviewState) {
    unlockVoice();
    setActive(state);
  }
  const fresh = () => begin(startState({ ...plan, test }));

  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">
          {saved ? "Your interview is still open" : "Ready for your interview?"}
        </h1>
        <p className="mx-auto mt-2 max-w-prose text-body text-muted">
          Turn your sound on and find a quiet place. It takes about 5 minutes. Your browser will ask to use the
          microphone. The officer is a computer, not USCIS.
        </p>
      </div>
      {!saved && (
        <fieldset>
          <legend className="mx-auto mb-3 text-small font-medium text-foreground">Civics questions from</legend>
          <div className="flex flex-wrap justify-center gap-3">
            {(["2025", "2008"] as const).map((version) => (
              <label
                key={version}
                className="press flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border-control bg-surface px-4 py-2 text-left has-checked:border-brand has-checked:bg-brand-soft"
              >
                <input
                  type="radio"
                  name="test"
                  value={version}
                  checked={test === version}
                  onChange={() => setTest(version)}
                  className="h-5 w-5 accent-brand"
                />
                <span className="text-body text-foreground">
                  {testByVersion(version).name}
                  <span className="block text-small text-muted">{testByVersion(version).bank} questions</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" size="lg" onClick={saved ? () => begin(saved) : fresh}>
          {saved ? "Go on" : "Start the interview"}
        </Button>
        {saved ? (
          <Button type="button" size="lg" variant="secondary" onClick={() => setStartOver(true)}>
            Start a new one
          </Button>
        ) : (
          <LinkButton href="/interview" size="lg" variant="secondary">
            Not now
          </LinkButton>
        )}
      </div>
    </main>
  );
}

function Interview({ initial, storageKey }: { initial: InterviewState; storageKey: string }) {
  const [state, dispatch] = useReducer(step, initial);
  const typing = useState(false);
  const { plan, phase, index, said, heard, repeated, sessionId } = state;

  useEffect(() => {
    try {
      if (phase === "done") sessionStorage.removeItem(storageKey);
      else sessionStorage.setItem(storageKey, JSON.stringify({ v: VERSION, state: forStorage(state) }));
    } catch {
      // Private mode: the interview just can't survive a reload.
    }
  }, [state, phase, storageKey]);

  // The civics answers become a normal finished practice session.
  useEffect(() => {
    if (!sessionId || phase !== "done") return;
    fetch(`/api/exam/sessions/${sessionId}/finish`, { method: "POST" }).catch(() => undefined);
  }, [sessionId, phase]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  useEffect(() => {
    // In braces: browsers may return a promise here, and React would take it for a cleanup.
    window.scrollTo({ top: 0 });
  }, [phase, index]);

  if (phase === "done") return <Scorecard state={state} onAccept={(turn) => dispatch({ type: "accept", turn })} />;

  const question = phase === "speaking" ? speakingQuestion(plan.speaking[index]) : undefined;
  const turnKey = `${phase}-${index}-${repeated}`;
  const again = repeated > 0 && said !== "";

  return (
    <>
      <header className="bar sticky top-0 z-30 border-b border-border">
        <div className="page flex h-14 items-center gap-2">
          <Link href="/interview" className={exitClass}>
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            <span className="sr-only">Leave the interview</span>
          </Link>
          <h1 className="truncate text-small tabular-nums text-foreground">
            {PART_NAMES[phase]}
            {partLength(phase) > 1 && (
              <span className="text-muted">
                , question {index + 1} of {partLength(phase)}
              </span>
            )}
          </h1>
          <MuteButton />
        </div>
        <ProgressBar
          value={(asked(state) / TOTAL) * 100}
          label="Interview progress"
          className="absolute inset-x-0 -bottom-px rounded-none"
        />
      </header>
      <main className="page flex flex-1 flex-col py-8 md:py-12">
        <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-8">
          {question && (
            <VoiceStep
              key={turnKey}
              lead={again ? said : index === 0 ? GREETING : said}
              question={again ? undefined : question.text}
              heard={heard}
              request={{ stage: "speaking", item: plan.speaking[index], repeated }}
              typing={typing}
              onEvent={dispatch}
            />
          )}
          {phase === "reading" && (
            <VoiceStep
              key={turnKey}
              lead={`${said} Now the reading test. Please read this sentence out loud.`.trim()}
              sentence={plan.reading}
              heard={heard}
              request={{ stage: "reading", item: plan.reading, repeated }}
              typing={typing}
              onEvent={dispatch}
            />
          )}
          {phase === "writing" && (
            <WritingStep
              key={turnKey}
              lead={`${said} Now the writing test. Please write this sentence.`.trim()}
              sentence={plan.writing}
              heard={heard}
              onEvent={dispatch}
            />
          )}
          {phase === "civics" && (
            <CivicsStep
              key={index}
              state={state}
              resumed={index === initial.index && initial.phase === "civics"}
              typing={typing}
              onEvent={dispatch}
            />
          )}
        </div>
      </main>
    </>
  );
}

type Typing = [typed: boolean, setTyped: (typed: boolean) => void];
type Request = { stage: "speaking" | "reading" | "civics"; item: string; repeated: number; sessionId?: string };

async function sendTurn(request: Request, answer: { audio: Blob } | { text: string } | "skip"): Promise<TurnReply> {
  const body = new FormData();
  for (const [key, value] of Object.entries(request)) if (value !== undefined) body.set(key, String(value));
  if (answer === "skip") body.set("skip", "1");
  else if ("text" in answer) body.set("text", answer.text);
  else body.set("audio", answer.audio, "answer");
  let res: Response;
  try {
    res = await fetch("/api/interview/turn", { method: "POST", body });
  } catch {
    throw new Error("The connection was lost. Try again.");
  }
  const data = (await res.json().catch(() => null)) as (TurnReply & { error?: string }) | null;
  if (!res.ok || !data)
    throw Object.assign(new Error(data?.error ?? "Something went wrong. Try again."), { status: res.status });
  return data;
}

/** The officer asks, the learner answers out loud. Mounted anew for everything the officer says. */
function VoiceStep({
  lead,
  question,
  sentence,
  heard,
  request,
  typing: [typed, setTyped],
  onEvent,
  onConflict,
}: {
  lead: string;
  question?: string;
  /** Reading test: on screen from the start, never read out by the officer. */
  sentence?: string;
  heard: string;
  request: Request;
  typing: Typing;
  onEvent: (event: InterviewEvent) => void;
  /** The server already has an answer to this question. */
  onConflict?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRecorder({ onAudio: (audio) => void send({ audio }), onError: setError });

  async function send(answer: Parameters<typeof sendTurn>[1]) {
    window.speechSynthesis?.cancel();
    setBusy(true);
    setError(null);
    try {
      const reply = await sendTurn(request, answer);
      if (reply.type !== "silent") return onEvent(reply);
      setError("We didn’t hear anything. Tap to record and speak a little louder.");
    } catch (err) {
      if ((err as { status?: number }).status === 409 && onConflict) return onConflict();
      setError((err as Error).message);
    }
    setBusy(false);
  }

  const judgeMyself = (passed: boolean) =>
    onEvent({
      type: "answered",
      reply: "Okay, thank you.",
      turn: { part: "reading", question: sentence ?? "", passed, feedback: "You checked this one yourself." },
    });

  return (
    <>
      <OfficerLine
        lead={lead}
        main={question}
        heard={heard}
        quiet={busy || recorder.status !== "idle"}
        takeFocus={!typed}
      />
      {sentence && (
        <p className="rounded-2xl border border-border bg-surface p-6 text-title-1 text-balance text-foreground">
          {sentence}
        </p>
      )}
      <AnswerPanel
        busy={busy}
        error={error}
        recorder={recorder}
        typed={typed}
        onTyped={(next) => {
          setError(null);
          setTyped(next);
        }}
        onText={(text) => void send({ text })}
        onSkip={sentence ? undefined : () => void send("skip")}
        typing={
          sentence && (
            <div className="flex flex-col gap-3 border-t border-border pt-8">
              <p className="text-body text-muted">
                Read it out loud. Did you say every important word without long stops?
              </p>
              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="secondary" onClick={() => judgeMyself(true)}>
                  Yes, I read it
                </Button>
                <Button type="button" variant="ghost" onClick={() => judgeMyself(false)}>
                  Not yet
                </Button>
              </div>
            </div>
          )
        }
      />
    </>
  );
}

/** The officer says a sentence, the learner types it. No microphone here, as on the real test. */
function WritingStep({
  lead,
  sentence,
  heard,
  onEvent,
}: {
  lead: string;
  sentence: string;
  heard: string;
  onEvent: (event: InterviewEvent) => void;
}) {
  const [peeked, setPeeked] = useState(false);
  return (
    <>
      <OfficerLine lead={lead} dictation={sentence} heard={heard} />
      <WritingTask
        sentence={sentence}
        onPeek={() => {
          window.speechSynthesis?.cancel();
          setPeeked(true);
        }}
        onResult={({ passed, missing }, written) =>
          onEvent({
            type: "answered",
            reply: passed ? "Good. Thank you." : "Okay, thank you.",
            turn: {
              part: "writing",
              question: sentence,
              passed,
              heard: written ?? "",
              feedback: [
                passed ? "You wrote every important word." : `Missing or different: ${missing.join(", ")}.`,
                peeked && "You looked at the sentence first, so practice this part by ear.",
              ]
                .filter(Boolean)
                .join(" "),
            },
          })
        }
      />
    </>
  );
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new Error(data?.error || "Something went wrong.");
  return data;
}

type Next = { done: true } | { done: false; question: DeliverableQuestion };

/** One civics question: gets it from the server, then works like any spoken question. */
function CivicsStep({
  state,
  resumed,
  typing,
  onEvent,
}: {
  state: InterviewState;
  /** The page was reloaded: the server may have one more answer than we do. */
  resumed: boolean;
  typing: Typing;
  onEvent: (event: InterviewEvent) => void;
}) {
  const { said, heard, repeated, index } = state;
  const [question, setQuestion] = useState<{ sessionId: string; id: string; stem: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loading = useRef(false);
  const session = useRef(state.sessionId);

  const load = useCallback(async (sync: boolean) => {
    if (loading.current) return;
    loading.current = true;
    setError(null);
    try {
      if (!session.current) {
        const { sessionId } = await api<{ sessionId: string }>("/api/exam/sessions", {
          mode: "practice",
          interview: state.plan.test,
        });
        session.current = sessionId;
        onEvent({ type: "session", sessionId });
      }
      const sessionId = session.current;
      if (sync) {
        const turns = await civicsSoFar(sessionId);
        // With more answers than here, this step is replaced by the next question.
        if (turns && turns.length > index) return onEvent({ type: "civics-sync", turns });
      }
      const next = await api<Next>(`/api/exam/sessions/${sessionId}/next`);
      if (next.done) onEvent({ type: "civics-over" });
      else setQuestion({ sessionId, id: next.question.id, stem: next.question.stem });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      loading.current = false;
    }
    // Everything used here belongs to this question; it is mounted anew for the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load(resumed && session.current !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the question appears
  }, [load]);

  if (!question)
    return error ? (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p className="text-body text-danger">{error}</p>
        <Button type="button" variant="secondary" onClick={() => void load(true)}>
          Try again
        </Button>
      </div>
    ) : (
      <p role="status" className="flex items-center gap-2 text-body text-muted">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> The officer is choosing a question
      </p>
    );

  const again = repeated > 0 && said !== "";
  const lead = again
    ? said
    : index === 0
      ? `${said} Now I will ask you ${partLength("civics")} civics questions.`.trim()
      : said;
  return (
    <VoiceStep
      key={repeated}
      lead={lead}
      question={again ? undefined : question.stem}
      heard={heard}
      request={{ stage: "civics", item: question.id, sessionId: question.sessionId, repeated }}
      typing={typing}
      onEvent={onEvent}
      onConflict={() => {
        setQuestion(null);
        void load(true);
      }}
    />
  );
}
