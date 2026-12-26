"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { listenOnce } from "@/components/exam/speech";

// Records one answer: tap to record, tap to send.

/** Best first. Chrome and Firefox record webm, iPhones and Safari mp4 (AAC); the newest ones can do both. */
const TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

/** A type this browser can record, or undefined to let it choose. */
const recordingType = (): string | undefined =>
  typeof MediaRecorder.isTypeSupported === "function" ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : undefined;

/** A recording is sent by itself after this long. */
export const MAX_SECONDS = 60;
/** People tap while they say the last word, so it records a little longer. */
const TAIL_MS = 400;
/** Shorter is a double tap, not an answer. */
const MIN_MS = 400;

const supported = () => typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
const noSubscription = () => () => {};
export const useCanRecord = () => useSyncExternalStore(noSubscription, supported, () => false);

const ERRORS: Record<string, string> = {
  NotAllowedError: "Your browser is blocking the microphone. Allow it for this site, or type your answer.",
  NotFoundError: "No microphone found. Type your answer instead.",
  NotReadableError: "Another app is using the microphone. Close it and try again, or type your answer.",
};

type Recording = { recorder: MediaRecorder; stream: MediaStream };
const release = (stream: MediaStream) => stream.getTracks().forEach((t) => t.stop());

export type Recorder = {
  status: "idle" | "starting" | "recording";
  seconds: number;
  /** What the microphone hears now, to show that it does. */
  stream?: MediaStream | null;
  start: () => void;
  stop: () => void;
  cancel: () => void;
};

/** Seconds since `status` became "recording". Calls `onLimit` when an answer gets too long. */
function useSeconds(status: Recorder["status"], onLimit: () => void): [number, (seconds: number) => void] {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (status !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => {
      const passed = Math.floor((Date.now() - started) / 1000);
      setSeconds(passed);
      if (passed >= MAX_SECONDS) onLimit();
    }, 250);
    return () => clearInterval(timer);
  }, [status, onLimit]);
  return [seconds, setSeconds];
}

/** The free interview: the browser writes the answer down, and nothing is sent to us. */
export function useDictation({
  onText,
  onError,
}: {
  /** `others` is what it could have been too. */
  onText: (text: string, others: string[]) => void;
  onError: (message: string) => void;
}): Recorder {
  const [status, setStatus] = useState<Recorder["status"]>("idle");
  const session = useRef<ReturnType<typeof listenOnce>>(null);
  const stop = useCallback(() => session.current?.stop(), []);
  const [seconds, setSeconds] = useSeconds(status, stop);
  const discard = useCallback(() => {
    session.current?.cancel();
    session.current = null;
  }, []);
  useEffect(() => discard, [discard]);

  function start() {
    if (session.current) return;
    setSeconds(0);
    let answered = false;
    try {
      session.current = listenOnce({
        text: (text, others) => {
          answered = true;
          onText(text, others);
        },
        error: (message) => {
          answered = true;
          onError(message);
        },
        end: () => {
          session.current = null;
          setStatus("idle");
          if (!answered) onError("We didn’t hear anything. Tap to record and speak a little louder.");
        },
      }, { untilStopped: true });
      setStatus(session.current ? "recording" : "idle");
    } catch {
      session.current = null;
      setStatus("idle");
      onError("The microphone didn’t start. Try again, or type your answer.");
    }
  }

  return {
    status,
    seconds,
    start,
    stop,
    cancel: () => {
      discard();
      setStatus("idle");
    },
  };
}

export function useRecorder({
  onAudio,
  onError,
}: {
  onAudio: (audio: Blob) => void;
  onError: (message: string) => void;
}): Recorder {
  const [status, setStatus] = useState<Recorder["status"]>("idle");
  const current = useRef<Recording | null>(null);
  /** Changes when a recording is no longer wanted, also while the browser still asks for permission. */
  const run = useRef(0);
  const busy = useRef(false);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const stop = useCallback(() => {
    const recorder = current.current?.recorder;
    setTimeout(() => {
      if (recorder?.state === "recording") recorder.stop();
    }, TAIL_MS);
  }, []);

  const [seconds, setSeconds] = useSeconds(status, stop);

  const discard = useCallback(() => {
    run.current += 1;
    busy.current = false;
    if (!current.current) return;
    const { recorder, stream } = current.current;
    current.current = null;
    recorder.onstop = null;
    if (recorder.state !== "inactive") recorder.stop();
    release(stream);
  }, []);
  /** Throws the recording away and turns the microphone off. */
  const cancel = useCallback(() => {
    discard();
    setStatus("idle");
  }, [discard]);

  // So does leaving the question.
  useEffect(() => {
    return discard;
  }, [discard]);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    const mine = ++run.current;
    setSeconds(0);
    setStream(null);
    setStatus("starting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      const media = stream;
      if (mine !== run.current) return release(media);
      const mimeType = recordingType();
      const recorder = new MediaRecorder(media, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64_000 });
      const parts: Blob[] = [];
      let started = Date.now();
      recorder.onstart = () => {
        started = Date.now();
        // Only now: what people say before this is lost.
        if (mine !== run.current) return;
        setStream(media);
        setStatus("recording");
      };
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) parts.push(e.data);
      };
      recorder.onstop = () => {
        // Turned off at once: the red light goes out, and iPhones switch back to the loudspeaker.
        release(media);
        current.current = null;
        busy.current = false;
        setStatus("idle");
        const audio = new Blob(parts, { type: recorder.mimeType || parts[0]?.type || mimeType });
        if (audio.size === 0 || Date.now() - started < MIN_MS + TAIL_MS) {
          onError("That was too short. Tap to record, answer, then tap to send.");
        } else onAudio(audio);
      };
      // Without a time slice: Safari's mp4 is only complete when it comes in one piece.
      recorder.start();
      current.current = { recorder, stream: media };
    } catch (err) {
      if (stream) release(stream);
      if (mine !== run.current) return;
      busy.current = false;
      setStatus("idle");
      onError(ERRORS[(err as DOMException)?.name] ?? "The microphone didn’t start. Try again, or type your answer.");
    }
  }

  return { status, seconds, stream, start: () => void start(), stop, cancel };
}
