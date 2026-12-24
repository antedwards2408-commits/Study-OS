"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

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

export type Recorder = ReturnType<typeof useRecorder>;

export function useRecorder({
  onAudio,
  onError,
}: {
  onAudio: (audio: Blob) => void;
  onError: (message: string) => void;
}) {
  const [status, setStatus] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const current = useRef<Recording | null>(null);
  /** Changes when a recording is no longer wanted, also while the browser still asks for permission. */
  const run = useRef(0);
  const busy = useRef(false);

  const stop = useCallback(() => {
    if (current.current?.recorder.state === "recording") current.current.recorder.stop();
  }, []);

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

  useEffect(() => {
    if (status !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => {
      const passed = Math.floor((Date.now() - started) / 1000);
      setSeconds(passed);
      if (passed >= MAX_SECONDS) stop();
    }, 250);
    return () => clearInterval(timer);
  }, [status, stop]);

  async function start() {
    if (busy.current) return;
    busy.current = true;
    const mine = ++run.current;
    setSeconds(0);
    setStatus("starting");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const media = stream;
      if (mine !== run.current) return release(media);
      const mimeType = recordingType();
      const recorder = new MediaRecorder(media, { ...(mimeType && { mimeType }), audioBitsPerSecond: 64_000 });
      const parts: Blob[] = [];
      let started = Date.now();
      recorder.onstart = () => {
        started = Date.now();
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
        if (audio.size === 0 || Date.now() - started < MIN_MS) {
          onError("That was too short. Tap to record, answer, then tap to send.");
        } else onAudio(audio);
      };
      // Without a time slice: Safari's mp4 is only complete when it comes in one piece.
      recorder.start();
      current.current = { recorder, stream: media };
      setStatus("recording");
    } catch (err) {
      if (stream) release(stream);
      if (mine !== run.current) return;
      busy.current = false;
      setStatus("idle");
      onError(ERRORS[(err as DOMException)?.name] ?? "The microphone didn’t start. Try again, or type your answer.");
    }
  }

  return { status, seconds, start: () => void start(), stop, cancel };
}
