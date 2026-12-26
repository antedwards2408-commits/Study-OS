"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mic, Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";
import { LANGUAGES, type Lang } from "@/lib/i18n/languages";

// Hearing the question and saying the answer, as on the real test. Both use what the browser
// has built in; where it has nothing, the buttons don't appear and typing still works.

type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | undefined {
  const w = window as unknown as Record<string, RecognitionClass | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

const noSubscription = () => () => {};
/** False on the server and until the page is interactive. */
const useSupported = (test: () => boolean) => useSyncExternalStore(noSubscription, test, () => false);
const canSpeak = () => "speechSynthesis" in window;
const canListen = () => recognitionClass() !== undefined;

export const useCanDictate = () => useSupported(canListen);
export const useCanSpeak = () => useSupported(canSpeak);

/** Kept while it is spoken: Chrome can drop it otherwise, and then never says that it ended. */
let speaking: SpeechSynthesisUtterance[] = [];

/** iPhones only speak after a tap. Call this in the tap that starts something which speaks later. */
export function unlockVoice() {
  if (canSpeak()) window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}

/** Says something out loud, after stopping what was being said. Does nothing without a voice. */
export function speak(
  text: string,
  { rate = 0.9, lang = "en", onEnd }: { rate?: number; lang?: Lang; onEnd?: (failed: boolean) => void } = {},
) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel();
  const own = lang === "en" ? undefined : findVoice(lang);
  // Chrome stops its online voices after about 15 seconds, so those read one sentence at a time.
  const parts = own && !own.localService ? (text.match(/[^.!?。！？؟।\n]+[.!?。！？؟।]*/g) ?? [text]).filter((p) => p.trim()) : [text];
  let over = false;
  const end = (failed: boolean) => {
    if (over) return;
    over = true;
    onEnd?.(failed);
  };
  const all = parts.map((part, i) => {
    const speech = new SpeechSynthesisUtterance(part);
    speech.lang = own?.lang.replace("_", "-") ?? (lang === "en" ? "en-US" : LANGUAGES[lang].tag);
    if (own) speech.voice = own;
    speech.rate = rate;
    if (i === parts.length - 1) speech.onend = () => end(false);
    speech.onerror = () => end(true);
    return speech;
  });
  speaking = all;
  for (const speech of speaking) window.speechSynthesis.speak(speech);
}

/** What devices call the language, where that isn't our own code. */
const VOICE_CODES: Partial<Record<Lang, RegExp>> = { tl: /^(tl|fil)\b/i, zh: /^(zh|cmn)[-_](cn|hans)/i };
const NEAR: Partial<Record<Lang, RegExp>> = { pt: /[-_]br/i, es: /[-_](us|mx|419)/i };
/** A voice of the device in this language. Many devices have none for Haitian Creole or Tagalog. */
export function findVoice(lang: Lang): SpeechSynthesisVoice | undefined {
  if (!canSpeak()) return undefined;
  const code = VOICE_CODES[lang] ?? new RegExp(`^${lang}([-_]|$)`, "i");
  const voices = window.speechSynthesis.getVoices().filter((v) => code.test(v.lang));
  // Our translations are written for these countries.
  const near = voices.filter((v) => NEAR[lang]?.test(v.lang));
  return near.find((v) => v.localService) ?? near[0] ?? voices.find((v) => v.localService) ?? voices[0];
}
function onVoices(listener: () => void) {
  if (!canSpeak()) return () => {};
  // Chrome only knows its voices a moment after the page has loaded.
  window.speechSynthesis.addEventListener?.("voiceschanged", listener);
  return () => window.speechSynthesis.removeEventListener?.("voiceschanged", listener);
}
/** English is always tried; another language only with a voice that can say it. */
export const useHasVoice = (lang: Lang) =>
  useSyncExternalStore(onVoices, () => (lang === "en" ? canSpeak() : findVoice(lang) !== undefined), () => false);

/** A small button at the end of a line that reads the line aloud. */
export function HearIcon({ text, lang = "en" }: { text: string; lang?: Lang }) {
  const t = useT();
  const supported = useHasVoice(lang);
  const [on, setOn] = useState(false);
  // Leaving the page stops the voice, but only if this button started it.
  const playing = useRef(false);
  useEffect(
    () => () => {
      if (playing.current) window.speechSynthesis?.cancel();
    },
    [],
  );
  if (!supported) return null;

  function toggle() {
    if (on) window.speechSynthesis.cancel();
    else
      speak(text, {
        lang,
        onEnd: () => {
          playing.current = false;
          setOn(false);
        },
      });
    playing.current = !on;
    setOn(!on);
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? t("Stop") : t("Hear: {text}", { text: text.length > 60 ? `${text.slice(0, 60)}…` : text })}
      className="press -my-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand-text hover:bg-fill"
    >
      {on ? (
        <Square className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      ) : (
        <Volume2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      )}
    </button>
  );
}

/** Something that can read text aloud. */
export type Voice = {
  speak: (text: string, options: { rate?: number; onEnd: () => void }) => void;
  stop: () => void;
};
const deviceVoice: Voice = { speak, stop: () => window.speechSynthesis?.cancel() };

/** Reads a question aloud. */
export function HearButton({
  text,
  label,
  rate,
  voice = deviceVoice,
}: {
  text: string;
  label?: string;
  rate?: number;
  voice?: Voice;
}) {
  const t = useT();
  const supported = useSupported(canSpeak);
  const [speaking, setSpeaking] = useState(false);

  // Leaving the question stops the voice.
  useEffect(() => () => voice.stop(), [voice]);

  if (!supported) return null;

  function toggle() {
    if (speaking) {
      voice.stop();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    voice.speak(text, { rate, onEnd: () => setSpeaking(false) });
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={toggle} className="-ms-4 self-start text-brand-text">
      {speaking ? (
        <Square className="h-4 w-4" strokeWidth={1.5} aria-hidden />
      ) : (
        <Volume2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      )}
      {speaking ? t("Stop") : (label ?? t("Hear the question"))}
    </Button>
  );
}

/** Some phones send everything said so far again as the next result. */
const joined = (parts: string[]) =>
  parts
    .filter((part, i) => !parts[i + 1]?.toLowerCase().startsWith(part.toLowerCase()))
    .join(" ")
    .trim();

/** How many ways to hear an answer the browser may give, the likeliest first. */
const ALTERNATIVES = 5;

/**
 * One spoken answer as text, by the browser's own speech service. Null where there is none. It ends
 * at the first silence; with `untilStopped` people may stop to think, and the text comes at the end.
 */
export function listenOnce(
  on: { text: (text: string, others: string[]) => void; error: (message: string) => void; end: () => void },
  { untilStopped = false } = {},
) {
  const Recognizer = recognitionClass();
  if (!Recognizer) return null;
  const next = new Recognizer();
  next.lang = "en-US";
  next.interimResults = false;
  next.continuous = untilStopped;
  next.maxAlternatives = ALTERNATIVES;
  let heard = "";
  let others: string[] = [];
  next.onresult = (event) => {
    const [first, ...rest] = Array.from({ length: ALTERNATIVES }, (_, i) =>
      joined(Array.from(event.results, (r) => (r[i] ?? r[0]).transcript.trim())),
    );
    heard = first;
    others = [...new Set(rest)].filter((other) => other && other !== first);
    if (heard && !untilStopped) on.text(heard, others);
  };
  next.onerror = (event) => {
    if (event.error !== "aborted" && !(untilStopped && heard)) on.error(MIC_ERRORS[event.error] ?? "That didn't work. Type your answer instead.");
  };
  next.onend = () => {
    if (untilStopped && heard) on.text(heard, others);
    on.end();
  };
  next.start();
  return {
    /** What was said so far still arrives. */
    stop: () => next.stop(),
    cancel: () => {
      next.onresult = next.onerror = next.onend = null;
      next.abort();
    },
  };
}

const MIC_ERRORS: Record<string, string> = {
  "not-allowed": "Your browser is blocking the microphone. Allow it for this site, or type your answer.",
  "service-not-allowed": "Your browser is blocking the microphone. Allow it for this site, or type your answer.",
  "audio-capture": "No microphone found. Type your answer instead.",
  "no-speech": "We didn't hear anything. Try again, or type your answer.",
  network: "Speaking needs an internet connection. Type your answer instead.",
};

/** Round microphone button: turns one spoken answer into text. */
export function DictateButton({
  label,
  disabled,
  onText,
  onError,
}: {
  label: string;
  disabled?: boolean;
  onText: (text: string) => void;
  onError: (message: string | null) => void;
}) {
  const t = useT();
  const supported = useCanDictate();
  const [listening, setListening] = useState(false);
  const session = useRef<ReturnType<typeof listenOnce>>(null);

  const stop = useCallback(() => {
    session.current?.cancel();
    session.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  if (!supported) return null;

  function toggle() {
    if (session.current) return session.current.stop();
    onError(null);
    window.speechSynthesis?.cancel();
    try {
      session.current = listenOnce({
        text: onText,
        error: onError,
        end: () => {
          session.current = null;
          setListening(false);
        },
      });
      setListening(session.current !== null);
    } catch {
      session.current = null;
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      aria-pressed={listening}
      aria-label={listening ? t("{label}: stop listening", { label }) : t("{label}: say it", { label })}
      className={cn(
        "press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full disabled:opacity-50",
        listening ? "bg-danger-soft text-danger" : "bg-fill text-foreground hover:bg-fill-strong",
      )}
    >
      {listening ? (
        <Square className="h-4 w-4 fill-current" strokeWidth={1.5} aria-hidden />
      ) : (
        <Mic className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      )}
    </button>
  );
}
