"use client";

import { useSyncExternalStore } from "react";
import { speak, unlockVoice, type Voice } from "@/components/exam/speech";
import { line, textOf, type Line } from "@/lib/interview/lines";

// The officer's voice: recordings from /api/interview/voice. Whatever can't be fetched or played is
// said by the voice of the device instead, so the interview never waits for this.

// ---- Mute, remembered in this browser ----

const KEY = "interview:muted";
const listeners = new Set<() => void>();
let muted: boolean | null = null;
export function isMuted(): boolean {
  if (muted === null) {
    try {
      muted = localStorage.getItem(KEY) === "1";
    } catch {
      muted = false;
    }
  }
  return muted;
}
export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Private mode: it stays muted until the page closes.
  }
  if (next) stopOfficer();
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useMuted = () => useSyncExternalStore(subscribe, isMuted, () => false);

// ---- Recordings ----

/** Longest wait for a recording before the device speaks. It may still arrive for the next time. */
export const LOAD_MS = 6000;
/** After a long wait the next ones are short, for a while. */
const SHORT_MS = 1000;
let slowUntil = 0;
const DOWNLOAD_MS = 25_000;
/** When the server has no voice, the device speaks for a while, without asking again. */
const REST_MS = 60_000;
let restUntil = 0;
const clips = new Map<string, Promise<string>>();

async function download({ text, id, signature }: Line): Promise<string> {
  const signal = AbortSignal.timeout(DOWNLOAD_MS);
  const res = await (id
    ? fetch(`/api/interview/voice/${id}`, { signal })
    : fetch("/api/interview/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, signature }),
        signal,
      }));
  if (!res.ok) {
    restUntil = Date.now() + REST_MS;
    throw new Error(`voice ${res.status}`);
  }
  return URL.createObjectURL(await res.blob());
}

function clip(l: Line): Promise<string> {
  const key = l.id ?? l.text;
  const known = clips.get(key);
  if (known) return known;
  if (Date.now() < restUntil || !(l.id || l.signature)) return Promise.reject(new Error("no recording"));
  const loading = download(l);
  clips.set(key, loading);
  loading.catch(() => clips.delete(key));
  return loading;
}

/** The recording, or an error when it takes too long now. */
function soon(recording: Promise<string>): Promise<string> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => {
        slowUntil = Date.now() + REST_MS;
        reject(new Error("too slow"));
      },
      Date.now() < slowUntil ? SHORT_MS : LOAD_MS,
    );
  });
  return Promise.race([recording, late]).finally(() => clearTimeout(timer));
}

/** Fetches what the officer will probably say next. */
export function prepare(lines: readonly Line[]) {
  if (!isMuted()) for (const l of lines) clip(l).catch(() => undefined);
}

// ---- Speaking ----

/** One player for everything: iPhones only let a player speak later when a tap has started it once. */
let player: HTMLAudioElement | null = null;
const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";

/** Call this in the tap that starts the interview. */
export function unlockOfficer() {
  unlockVoice();
  player ??= new Audio();
  player.src = SILENCE;
  player.play().catch(() => undefined);
}

type Pace = "normal" | "slow" | "slower";
/** Speed of a recording, and of the voice of the device, which is faster by itself. */
const SPEED: Record<Pace, [recording: number, device: number]> = {
  normal: [1, 0.9],
  slow: [0.85, 0.8],
  slower: [0.7, 0.6],
};

function play(url: string, speed: number, onStart?: () => void): Promise<void> {
  const audio = (player ??= new Audio());
  return new Promise((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("The recording did not play."));
    audio.src = url;
    // Loading sets the speed back.
    audio.playbackRate = speed;
    audio.play().then(onStart, reject);
  });
}

/** What is being said now. */
let current: { onEnd?: () => void } | null = null;

/** The officer stops talking. `onEnd` of what was being said still runs. */
export function stopOfficer() {
  const was = current;
  current = null;
  player?.pause();
  window.speechSynthesis?.cancel();
  was?.onEnd?.();
}

/** Says the lines one after the other, after stopping what was being said. */
export function officerSays(
  lines: readonly Line[],
  { pace = "normal", onStart, onEnd }: { pace?: Pace; onStart?: () => void; onEnd?: () => void } = {},
) {
  stopOfficer();
  const mine = { onEnd };
  current = mine;
  const [speed, rate] = SPEED[pace];
  const done = () => {
    if (current !== mine) return;
    current = null;
    onEnd?.();
  };

  const recordings = lines.map(clip);
  // Each one is looked at when it is its turn; until then a failure is nobody's business.
  recordings.forEach((r) => r.catch(() => undefined));
  void (async () => {
    for (const [i, recording] of recordings.entries()) {
      try {
        const url = await soon(recording);
        if (current !== mine) return;
        await play(url, speed, onStart);
      } catch {
        if (current !== mine) return;
        onStart?.();
        if (!("speechSynthesis" in window)) return done();
        return speak(textOf(lines.slice(i)), { rate, onEnd: done });
      }
      if (current !== mine) return;
    }
    done();
  })();
}

/** Stops, and forgets the recordings: some answer what the learner said. */
export function dismissOfficer() {
  stopOfficer();
  for (const loading of clips.values()) loading.then(URL.revokeObjectURL, () => undefined);
  clips.clear();
}

/** The same voice for the buttons that read a sentence out. */
export const officerVoice: Voice = {
  speak: (text, { rate = 1, onEnd }) => officerSays([line(text)], { pace: rate < 1 ? "slower" : "normal", onEnd }),
  stop: stopOfficer,
};
