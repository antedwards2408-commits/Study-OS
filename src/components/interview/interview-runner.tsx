"use client";

import { HelpAgain } from "@/components/exam/help-language";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Loader2, X } from "lucide-react";
import { WritingTask } from "@/components/english/tasks";
import { useCanDictate } from "@/components/exam/speech";
import { exitClass } from "@/components/exam/session-chrome";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { civicsSoFar } from "@/lib/actions/interview";
import { testByVersion, type CivicsVersion } from "@/lib/exam/civics";
import { FREE_CIVICS, line, questionLine, type Line } from "@/lib/interview/lines";
import { GREETING, PHRASES, civicsIntro, ownSpeakingPlan, speakingQuestion } from "@/lib/interview/script";
import { PART_NAMES, type InterviewScores } from "@/lib/interview/scores";
import {
  forStorage,
  partLength,
  progress,
  startState,
  step,
  type InterviewEvent,
  type InterviewPlan,
  type InterviewState,
} from "@/lib/interview/state";
import { freeTurn, type FreeCivicsQuestion } from "@/lib/interview/free";
import type { TurnReply } from "@/lib/interview/judge";
import type { MyForm } from "@/lib/interview/my-form";
import type { DeliverableQuestion } from "@/types/exam";
import { AnswerPanel } from "./answer-panel";
import { MuteButton, OfficerLine } from "./officer";
import { useMyForm } from "./my-form-store";
import { useCanRecord, useDictation, useRecorder } from "./recorder";
import { Scorecard } from "./scorecard";
import { dismissOfficer, officerVoice, prepare, stopOfficer, unlockOfficer } from "./voice";
import { useT } from "@/components/i18n/lang-provider";

/** Changes when the saved shape does, so an interview from before an update is not opened. */
const VERSION = 4;
const noSubscription = () => () => {};

function readSaved(raw: string | null): InterviewState | null {
  try {
    const { v, state } = raw ? (JSON.parse(raw) as { v?: number; state?: InterviewState }) : {};
    return v === VERSION && state && state.phase !== "done" ? state : null;
  } catch {
    return null;
  }
}

type InterviewLength = "short" | "full";
const LENGTHS: Record<InterviewLength, { name: string; detail: string }> = {
  short: { name: "Short", detail: "About 5 minutes" },
  full: { name: "Full length", detail: "Like the real one, about 20 minutes" },
};

/** The whole interview, one question at a time. Nothing about the learner's application is kept. */
export function InterviewRunner({
  plans,
  previous,
  storageKey,
  userId,
}: {
  plans: Record<InterviewLength, InterviewPlan>;
  /** Scores of the last interview, to compare with. */
  previous: InterviewScores | null;
  storageKey: string;
  userId: string;
}) {
  const t = useT();
  const [active, setActive] = useState<InterviewState | null>(null);
  const form = useMyForm(userId);
  const filled = Object.keys(form).length;
  /** Null until the learner picks: about their own form, if they have filled it in. */
  const [ownPicked, setOwn] = useState<boolean | null>(null);
  const own = filled > 0 && (ownPicked ?? true);
  // Saving the scores loads the page again, and then the last interview is this one.
  const [compareWith] = useState(previous);
  const [length, setLength] = useState<InterviewLength>("short");
  const [test, setTest] = useState<CivicsVersion>(plans.short.test);
  const [saved, forget] = useSaved(storageKey);

  if (active) return <Interview initial={active} previous={compareWith} storageKey={storageKey} form={form} />;

  function begin(state: InterviewState) {
    unlockOfficer();
    setActive(state);
  }
  function fresh() {
    const plan = { ...plans[length], test };
    begin(
      startState(
        own ? { ...plan, own, speaking: ownSpeakingPlan(plan.full, (id) => id in form).map((q) => q.id) } : plan,
      ),
    );
  }

  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">
          {saved ? t("Your interview is still open") : t("Ready for your interview?")}
        </h1>
        <p className="mx-auto mt-2 max-w-prose text-body text-muted">
          {t("Turn your sound on and find a quiet place. Your browser will ask to use the microphone. The officer is a computer, not USCIS.")}
        </p>
      </div>
      {!saved && (
        <>
          <Choices legend={t("Length")}>
            {(["short", "full"] as const).map((l) => (
              <Choice key={l} group="length" value={l} checked={length === l} onPick={() => setLength(l)} {...LENGTHS[l]} />
            ))}
          </Choices>
          {filled > 0 ? (
            <Choices legend={t("Questions about you")}>
              <Choice
                group="own"
                value="own"
                checked={own}
                onPick={() => setOwn(true)}
                name="From my form"
                detail={t("The officer compares your answers with it")}
              />
              <Choice
                group="own"
                value="any"
                checked={!own}
                onPick={() => setOwn(false)}
                name="Any questions"
                detail="You can use made-up details"
              />
            </Choices>
          ) : (
            <p className="max-w-prose text-body text-muted">
              {t.rich("Want the officer to check your answers against your own Form N-400? {link}", {
                link: (
                  <Link href="/interview/form" className="text-brand-text underline underline-offset-4">
                    {t("Fill it in first")}
                  </Link>
                ),
              })}
            </p>
          )}
          <TestChoice value={test} onPick={setTest} />
        </>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" size="lg" onClick={saved ? () => begin(saved) : fresh}>
          {saved ? t("Go on") : t("Start the interview")}
        </Button>
        {saved ? (
          <Button type="button" size="lg" variant="secondary" onClick={forget}>
            {t("Start a new one")}
          </Button>
        ) : (
          <LinkButton href="/interview" size="lg" variant="secondary">
            {t("Not now")}
          </LinkButton>
        )}
      </div>
    </main>
  );
}

/** An interview this browser tab still has open. The second value forgets it. */
function useSaved(storageKey: string): [InterviewState | null, () => void] {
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
  return [startOver ? null : found, () => setStartOver(true)];
}

/** The free interview: fixed questions and a recorded officer. Answers are checked in the browser. */
export function FreeInterviewRunner({
  used,
  plans,
  civics,
  storageKey,
}: {
  /** This account has had its interview. */
  used: boolean;
  plans: Record<CivicsVersion, InterviewPlan>;
  civics: Record<CivicsVersion, FreeCivicsQuestion[]>;
  storageKey: string;
}) {
  const t = useT();
  const [active, setActive] = useState<InterviewState | null>(null);
  const [test, setTest] = useState<CivicsVersion | null>(null);
  const [found, forget] = useSaved(storageKey);
  const canDictate = useCanDictate();
  /** Only tests with all their questions in the bank. */
  const ready = VERSIONS.filter((v) => civics[v].length === FREE_CIVICS[v].length);
  const saved = found && ready.includes(found.plan.test) ? found : null;

  if (active)
    return <Interview initial={active} previous={null} storageKey={storageKey} civics={civics[active.plan.test]} />;

  if (used || ready.length === 0)
    return (
      <main className="page flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
        <div>
          <h1 className="text-title-1 text-foreground">{t("Mock interview")}</h1>
          <p className="mx-auto mt-2 max-w-prose text-body text-muted">
            {used
              ? t("You have had your free interview. With full access you can practice as often as you like: new questions each time, an AI officer who checks every answer, and questions about your own form.")
              : t("The official questions aren't loaded yet. Check back soon.")}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <LinkButton href="/pricing" size="lg">
            {t("Get full access")}
          </LinkButton>
          <LinkButton href="/interview" size="lg" variant="secondary">
            {used ? t("Your result") : t("Not now")}
          </LinkButton>
        </div>
      </main>
    );

  function begin(state: InterviewState) {
    unlockOfficer();
    setActive(state);
  }

  return (
    <main className="page flex flex-1 flex-col items-center justify-center gap-8 py-16 text-center">
      <div>
        <h1 className="text-title-1 text-foreground">
          {saved ? t("Your interview is still open") : t("Ready for your free interview?")}
        </h1>
        <p className="mx-auto mt-2 max-w-prose text-body text-muted">
          {canDictate
            ? t("Turn your sound on and find a quiet place. Your browser will ask to use the microphone. The officer is a recording, not USCIS.")
            : t("Turn your sound on and find a quiet place. This browser can't listen, so you type your answers. The officer is a recording, not USCIS.")}
        </p>
      </div>
      {!saved && <TestChoice versions={ready} value={test} onPick={setTest} />}
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          type="button"
          size="lg"
          disabled={!saved && !test}
          onClick={() => (saved ? begin(saved) : test && begin(startState(plans[test])))}
        >
          {saved ? t("Go on") : t("Start the interview")}
        </Button>
        {saved ? (
          <Button type="button" size="lg" variant="secondary" onClick={forget}>
            {t("Start a new one")}
          </Button>
        ) : (
          <LinkButton href="/interview" size="lg" variant="secondary">
            {t("Not now")}
          </LinkButton>
        )}
      </div>
    </main>
  );
}

const VERSIONS: readonly CivicsVersion[] = ["2025", "2008"];

function TestChoice({
  versions = VERSIONS,
  value,
  onPick,
}: {
  versions?: readonly CivicsVersion[];
  value: CivicsVersion | null;
  onPick: (version: CivicsVersion) => void;
}) {
  const t = useT();
  return (
    <Choices legend={t("Civics questions from")}>
      {versions.map((version) => (
        <Choice
          key={version}
          group="test"
          value={version}
          checked={value === version}
          onPick={() => onPick(version)}
          name={testByVersion(version).name}
          detail={testByVersion(version).filed}
        />
      ))}
    </Choices>
  );
}

function Choices({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mx-auto mb-3 text-small font-medium text-foreground">{legend}</legend>
      <div className="flex flex-wrap justify-center gap-3">{children}</div>
    </fieldset>
  );
}

function Choice({
  group,
  value,
  checked,
  onPick,
  name,
  detail,
}: {
  group: string;
  value: string;
  checked: boolean;
  onPick: () => void;
  name: string;
  detail: string;
}) {
  const t = useT();
  return (
    <label className="press flex min-h-14 w-full max-w-80 cursor-pointer items-center gap-3 rounded-xl border border-border-control bg-surface px-4 py-2 text-start has-checked:border-brand has-checked:bg-brand-soft sm:w-auto">
      <input
        type="radio"
        name={group}
        value={value}
        checked={checked}
        onChange={onPick}
        className="h-5 w-5 shrink-0 accent-brand"
      />
      <span className="text-body text-foreground">
        {t(name).replace(/^./, (letter) => letter.toUpperCase())}
        <span className="block text-small text-muted">{t(detail)}</span>
      </span>
    </label>
  );
}

const isLine = (l: Line | undefined): l is Line => l !== undefined;

/** What the officer says before the current question, after the reply to the last answer. */
function introduction({ plan, phase, index }: InterviewState): Line[] {
  switch (phase) {
    case "speaking": {
      const intro = speakingQuestion(plan.speaking[index])?.intro;
      return [index === 0 ? line(GREETING) : undefined, intro ? line(intro) : undefined].filter(isLine);
    }
    case "reading":
      return [line(index === 0 ? PHRASES.reading : PHRASES.readAnother)];
    case "writing":
      return [line(index === 0 ? PHRASES.writing : PHRASES.writeAnother)];
    case "civics":
      return index === 0 ? [line(civicsIntro(partLength(plan, "civics"), plan.full))] : [];
    default:
      return [];
  }
}

/** What comes after the current question, if nothing unusual happens. */
function upcoming(state: InterviewState): Line[] {
  const { plan, phase, index } = state;
  if (phase === "speaking" && index + 1 < plan.speaking.length) {
    const next = { ...state, index: index + 1 };
    return [...introduction(next), line(speakingQuestion(plan.speaking[index + 1])?.text ?? "")];
  }
  if (phase === "speaking") return introduction({ ...state, phase: "reading", index: 0 });
  if (phase === "reading") return [...introduction({ ...state, phase: "writing", index: 0 }), line(plan.writing[0])];
  if (phase === "writing") return introduction({ ...state, phase: "civics", index: 0 });
  return [];
}

function Interview({
  initial,
  previous,
  storageKey,
  form,
  civics,
}: {
  initial: InterviewState;
  previous: InterviewScores | null;
  storageKey: string;
  /** The learner's own form. Each answer takes along only what it says about that question. */
  form?: MyForm;
  /** The free interview: its civics questions, with their answers. */
  civics?: readonly FreeCivicsQuestion[];
}) {
  const t = useT();
  const [state, dispatch] = useReducer(step, initial);
  const typing = useState(false);
  const { plan, phase, index, said, heard, repeated } = state;

  useEffect(() => {
    try {
      if (phase === "done") sessionStorage.removeItem(storageKey);
      else sessionStorage.setItem(storageKey, JSON.stringify({ v: VERSION, state: forStorage(state) }));
    } catch {
      // Private mode: the interview just can't survive a reload.
    }
  }, [state, phase, storageKey]);

  useEffect(() => dismissOfficer, []);
  // Fetched while the learner answers, so that the officer goes on without a pause.
  useEffect(() => {
    prepare(upcoming(state));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for every question
  }, [phase, index]);
  useEffect(() => {
    // In braces: browsers may return a promise here, and React would take it for a cleanup.
    window.scrollTo({ top: 0 });
  }, [phase, index]);

  if (phase === "done")
    return (
      <HelpAgain>
        <Scorecard
          state={state}
          previous={previous}
          onAccept={(turn) => dispatch({ type: "accept", turn })}
          onGoOn={() => dispatch({ type: "resume" })}
        />
      </HelpAgain>
    );

  const question = phase === "speaking" ? speakingQuestion(plan.speaking[index]) : undefined;
  const freeQuestion = phase === "civics" ? civics?.[index] : undefined;
  const turnKey = `${phase}-${index}-${repeated}`;
  const again = repeated > 0 && said.length > 0;
  const lead = again ? said : [...said, ...introduction(state)];
  const length = partLength(plan, phase);

  return (
    <>
      <header className="bar sticky top-0 z-30 border-b border-border">
        <div className="page flex h-14 items-center gap-2">
          <Link href="/interview" className={exitClass}>
            <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            <span className="sr-only">{t("Leave the interview")}</span>
          </Link>
          <h1 className="truncate text-small tabular-nums text-foreground">
            {t(PART_NAMES[phase])}
            {length > 1 && (
              <span className="text-muted">
                {t(
                  phase === "reading" || phase === "writing"
                    ? ", try {n} of {total}"
                    : plan.full && phase === "civics"
                      ? ", question {n} of up to {total}"
                      : ", question {n} of {total}",
                  { n: index + 1, total: length },
                )}
              </span>
            )}
          </h1>
          <MuteButton />
        </div>
        <ProgressBar
          value={progress(state) * 100}
          label={t("Interview progress")}
          className="absolute inset-x-0 -bottom-px rounded-none"
        />
      </header>
      <main className="page flex flex-1 flex-col py-8 md:py-12">
        <div className="mx-auto flex w-full max-w-[720px] flex-1 flex-col gap-8">
          {question && (
            <VoiceStep
              key={turnKey}
              lead={lead}
              question={again ? undefined : line(question.text)}
              heard={heard}
              request={{
                stage: "speaking",
                item: plan.speaking[index],
                repeated,
                form: plan.own ? form?.[plan.speaking[index]] : undefined,
              }}
              typing={typing}
              civics={civics}
              onEvent={dispatch}
            />
          )}
          {phase === "reading" && (
            <VoiceStep
              key={turnKey}
              lead={lead}
              sentence={plan.reading[index]}
              heard={heard}
              request={{ stage: "reading", item: plan.reading[index], repeated }}
              typing={typing}
              civics={civics}
              onEvent={dispatch}
            />
          )}
          {phase === "writing" && (
            <WritingStep
              key={turnKey}
              lead={lead}
              sentence={plan.writing[index]}
              heard={heard}
              onEvent={dispatch}
            />
          )}
          {freeQuestion && (
            <VoiceStep
              key={turnKey}
              lead={lead}
              question={again ? undefined : questionLine(freeQuestion.id, freeQuestion.stem)}
              heard={heard}
              request={{ stage: "civics", item: freeQuestion.id, repeated }}
              typing={typing}
              civics={civics}
              onEvent={dispatch}
            />
          )}
          {phase === "civics" && !civics && (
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
type Request = { stage: "speaking" | "reading" | "civics"; item: string; repeated: number; sessionId?: string; form?: string };

async function sendTurn(
  request: Request,
  answer: { audio: Blob } | { text: string } | "skip",
  insist = false,
): Promise<TurnReply> {
  const body = new FormData();
  for (const [key, value] of Object.entries(request)) if (value !== undefined) body.set(key, String(value));
  if (insist) body.set("insist", "1");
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
  civics,
  onEvent,
  onConflict,
}: {
  lead: Line[];
  question?: Line;
  /** Reading test: on screen from the start, never read out by the officer. */
  sentence?: string;
  heard: string;
  request: Request;
  typing: Typing;
  /** Set in the free interview, where nothing goes to the server. */
  civics?: readonly FreeCivicsQuestion[];
  onEvent: (event: InterviewEvent) => void;
  /** The server already has an answer to this question. */
  onConflict?: () => void;
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audio = useRecorder({ onAudio: (audio) => void send({ audio }), onError: setError });
  const dictation = useDictation({ onText: answerFree, onError: setError });
  const canRecord = useCanRecord();
  const canDictate = useCanDictate();
  const unclear = useRef(false);

  function answerFree(text: string, others: string[] = []) {
    stopOfficer();
    setError(null);
    const turn = (heard: string) => freeTurn(request, heard, civics ?? [], t("Missing or different:"));
    const passes = (r: ReturnType<typeof turn>) => r.type === "answered" && r.turn.passed;
    let reply = turn(text);
    // The browser's first guess can be a word that only sounds like the right one.
    if (!passes(reply)) reply = others.map(turn).find(passes) ?? reply;
    if (reply.type !== "silent") onEvent(reply);
  }

  async function send(answer: Parameters<typeof sendTurn>[1]) {
    stopOfficer();
    setBusy(true);
    setError(null);
    try {
      const reply = await sendTurn(request, answer, unclear.current);
      if (reply.type === "answered" && reply.turn.mismatch)
        return onEvent({ ...reply, turn: { ...reply.turn, form: request.form } });
      if (reply.type !== "silent") return onEvent(reply);
      unclear.current = reply.unclear === true;
      setError(
        reply.unclear
          ? "We couldn’t hear that clearly. Hold your phone closer and say it again."
          : "We didn’t hear anything. Tap to record and speak a little louder.",
      );
    } catch (err) {
      if ((err as { status?: number }).status === 409 && onConflict) return onConflict();
      setError((err as Error).message);
    }
    setBusy(false);
  }

  const judgeMyself = (passed: boolean) =>
    onEvent({
      type: "answered",
      reply: [line(PHRASES.thanks)],
      turn: { part: "reading", question: sentence ?? "", passed, feedback: "You checked this one yourself." },
    });

  return (
    <>
      <OfficerLine
        lead={lead}
        main={question}
        heard={heard}
        quiet={busy || audio.status !== "idle" || dictation.status !== "idle"}
        takeFocus={!typed}
      />
      {sentence && (
        <p lang="en" className="rounded-2xl border border-border bg-surface p-6 text-title-1 text-balance text-foreground">
          {sentence}
        </p>
      )}
      <AnswerPanel
        busy={busy}
        error={error}
        recorder={civics ? dictation : audio}
        canRecord={civics ? canDictate : canRecord}
        typed={typed}
        onTyped={(next) => {
          setError(null);
          setTyped(next);
        }}
        onText={(text) => (civics ? answerFree(text) : void send({ text }))}
        onSkip={sentence ? undefined : () => (civics ? answerFree("") : void send("skip"))}
        typing={
          sentence && (
            <div className="flex flex-col gap-3 border-t border-border pt-8">
              <p className="text-body text-muted">
                {t("Read it out loud. Did you say every important word without long stops?")}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="secondary" onClick={() => judgeMyself(true)}>
                  {t("Yes, I read it")}
                </Button>
                <Button type="button" variant="ghost" onClick={() => judgeMyself(false)}>
                  {t("Not yet")}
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
  lead: Line[];
  sentence: string;
  heard: string;
  onEvent: (event: InterviewEvent) => void;
}) {
  const t = useT();
  const [peeked, setPeeked] = useState(false);
  return (
    <>
      <OfficerLine lead={lead} dictation={line(sentence)} heard={heard} />
      <WritingTask
        sentence={sentence}
        voice={officerVoice}
        onPeek={() => {
          stopOfficer();
          setPeeked(true);
        }}
        onResult={({ passed, missing }, written) =>
          onEvent({
            type: "answered",
            reply: [line(passed ? PHRASES.good : PHRASES.thanks)],
            turn: {
              part: "writing",
              question: sentence,
              passed,
              heard: written ?? "",
              feedback: [
                passed ? t("You wrote every important word.") : `${t("Missing or different:")} ${missing.join(", ")}.`,
                peeked && t("You looked at the sentence first, so practice this part by ear."),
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
  const t = useT();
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
          full: state.plan.full,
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
        <p className="text-body text-danger">{t(error)}</p>
        <Button type="button" variant="secondary" onClick={() => void load(true)}>
          {t("Try again")}
        </Button>
      </div>
    ) : (
      <p role="status" className="flex items-center gap-2 text-body text-muted">
        {t.rich("{loader2} The officer is choosing a question", { loader2: <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> })}
      </p>
    );

  const again = repeated > 0 && said.length > 0;
  return (
    <VoiceStep
      key={repeated}
      lead={again ? said : [...said, ...introduction(state)]}
      question={again ? undefined : questionLine(question.id, question.stem)}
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
