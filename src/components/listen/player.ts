import { speak, unlockVoice } from "@/components/exam/speech";
import type { Lang } from "@/lib/i18n/languages";
import type { ListenItem } from "@/lib/exam/listen";
import type { Line } from "@/lib/interview/lines";
import { makeTrack, type Track } from "./track";

// Plays questions one after the other, hands-free. Recordings are fetched two questions ahead, so
// that it goes on without a gap, also in a tunnel. Without recordings the voice of the device
// reads, which only works while the screen is on.

export type Phase = "question" | "pause" | "answer" | "meaning";
export type PlayerState = {
  index: number;
  status: "stopped" | "loading" | "playing" | "paused";
  phase: Phase;
  /** The device reads, because there is no recording. */
  device: boolean;
  /** The device couldn't read either. */
  silent: boolean;
};

export type Options = {
  pause: number;
  slow: boolean;
  /** What a question and its answer mean, to say after them in the learner's language. Null when they don't want it. */
  meaning?: { lang: Lang; of: (item: ListenItem) => string | null } | null;
};

/** A phone that locks in the middle of a sentence never says that it has finished. */
const MEANING_MS = 45_000;

const AHEAD = 2;
/** Tracks kept in memory: the one before, this one and the ones ahead. */
const KEPT = AHEAD + 3;
const DOWNLOAD_MS = 20_000;
/** After a failed recording the device reads for a while, without asking the server each time. */
const REST_MS = 60_000;
const SLOW = 0.85;
const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQQAAACAgICA";

type Loaded = Track & { url: string };

async function recording({ id }: Line): Promise<ArrayBuffer> {
  const res = await fetch(`/api/interview/voice/${id}`, { signal: AbortSignal.timeout(DOWNLOAD_MS) });
  if (!res.ok) throw new Error(`voice ${res.status}`);
  return res.arrayBuffer();
}

export class ListenPlayer {
  private state: PlayerState = { index: 0, status: "stopped", phase: "question", device: false, silent: false };
  private listeners = new Set<() => void>();
  private audio: HTMLAudioElement | null = null;
  private tracks = new Map<string, Promise<Loaded>>();
  /** Goes up with everything that is started or stopped, so that what comes late does nothing. */
  private run = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private restUntil = 0;
  private lock: WakeLockSentinel | null = null;
  private items: readonly ListenItem[] = [];
  private options: Options = { pause: 5, slow: false };

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  snapshot = () => this.state;

  private set(change: Partial<PlayerState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((l) => l());
  }

  /** Other questions, from this one on. Stops what is playing. */
  open(items: readonly ListenItem[], index: number) {
    this.stop();
    this.items = items;
    this.set({ index: Math.min(Math.max(0, index), Math.max(0, items.length - 1)), status: "stopped", phase: "question" });
  }

  /** The speed changes at once, the time to answer from the next question on. */
  setOptions(options: Options) {
    this.options = options;
    if (this.audio) this.audio.playbackRate = options.slow ? SLOW : 1;
  }

  /** Call this in a tap: phones only play sound that a tap has started. */
  play() {
    if (this.items.length === 0) return;
    if (this.state.status === "paused" && !this.state.device && this.audio?.dataset.track) {
      this.set({ status: "playing" });
      void this.audio.play().catch(() => this.set({ status: "paused" }));
      return;
    }
    this.unlock();
    void this.start(this.state.index);
  }

  pause() {
    if (this.state.device || this.state.status === "loading" || this.state.phase === "meaning") {
      // Read by the device: it starts the question again.
      this.halt();
      if (this.audio) delete this.audio.dataset.track;
    } else this.audio?.pause();
    this.release();
    this.set({ status: "paused" });
  }

  /** To the next question or the one before. The list starts again at the end. */
  skip(by: number) {
    const { length } = this.items;
    if (length === 0) return;
    const index = (this.state.index + by + length) % length;
    if (this.state.status === "playing" || this.state.status === "loading") {
      this.unlock();
      void this.start(index);
    } else {
      this.halt();
      if (this.audio) delete this.audio.dataset.track;
      this.set({ index, status: "stopped", phase: "question" });
    }
  }

  stop() {
    this.halt();
    this.release();
    for (const loading of this.tracks.values()) loading.then((t) => URL.revokeObjectURL(t.url), () => undefined);
    this.tracks.clear();
    if (this.audio) delete this.audio.dataset.track;
    this.set({ status: "stopped", phase: "question" });
  }

  private halt() {
    this.run += 1;
    clearTimeout(this.timer);
    this.audio?.pause();
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }

  private unlock() {
    if (this.audio) return;
    unlockVoice();
    this.audio = new Audio(SILENCE);
    this.audio.play().catch(() => undefined);
  }

  private track(index: number): Promise<Loaded> {
    const item = this.items[index];
    const { pause } = this.options;
    const key = `${item.id}|${pause}`;
    const known = this.tracks.get(key);
    if (known) return known;
    if (Date.now() < this.restUntil) return Promise.reject(new Error("no recording"));
    const loading = Promise.all([recording(item.question), recording(item.answer)]).then(([q, a]) => {
      const track = makeTrack(q, a, pause);
      if (!track) throw new Error("not our format");
      return { ...track, url: URL.createObjectURL(track.file) };
    });
    this.tracks.set(key, loading);
    loading.catch(() => {
      this.tracks.delete(key);
      this.restUntil = Date.now() + REST_MS;
    });
    // The oldest go first; the one that plays is always among the newest.
    for (const [old, track] of [...this.tracks].slice(0, -KEPT)) {
      this.tracks.delete(old);
      track.then((t) => URL.revokeObjectURL(t.url), () => undefined);
    }
    return loading;
  }

  private async start(index: number) {
    this.halt();
    const mine = this.run;
    this.set({ index, status: "loading", phase: "question", silent: false });
    let track: Loaded;
    try {
      track = await this.track(index);
    } catch {
      if (this.run === mine) this.readAloud(index, mine);
      return;
    }
    const { audio } = this;
    if (this.run !== mine || !audio) return;
    audio.onended = () => this.run === mine && this.sayMeaning(index, mine);
    audio.onerror = () => this.run === mine && this.readAloud(index, mine);
    audio.ontimeupdate = () => {
      if (this.run !== mine) return;
      const at = audio.currentTime;
      const phase = at < track.questionEnds ? "question" : at < track.answerStarts ? "pause" : "answer";
      if (phase !== this.state.phase) this.set({ phase });
    };
    // The phone's own pause button, or a call.
    audio.onpause = () => this.run === mine && !audio.ended && this.set({ status: "paused" });
    audio.onplay = () => this.run === mine && this.set({ status: "playing" });
    audio.src = track.url;
    audio.dataset.track = String(index);
    audio.playbackRate = this.options.slow ? SLOW : 1;
    // The meaning is read by the device, which needs the screen on.
    if (this.options.meaning) void this.keepAwake();
    else this.release();
    this.set({ status: "playing", device: false });
    try {
      await audio.play();
    } catch (err) {
      // Not allowed without a tap: wait for one. Anything else: the device reads.
      if (this.run !== mine || (err as Error).name === "AbortError") return;
      if ((err as Error).name === "NotAllowedError") return this.set({ status: "paused" });
      return this.readAloud(index, mine);
    }
    if (this.run !== mine) return;
    for (let i = 1; i <= AHEAD && i < this.items.length; i++)
      this.track((index + i) % this.items.length).catch(() => undefined);
  }

  /** The meaning in the learner's language, by the device, then the next question. Locked phones can't speak: there it is left out. */
  private sayMeaning(index: number, mine: number) {
    const { meaning, slow } = this.options;
    const text = meaning?.of(this.items[index]);
    let gone = false;
    const next = () => {
      document.removeEventListener("visibilitychange", locked);
      if (gone || this.run !== mine) return;
      gone = true;
      void this.start((index + 1) % this.items.length);
    };
    const locked = () => {
      if (document.hidden || this.run !== mine) next();
    };
    if (!meaning || !text || document.hidden) return next();
    this.set({ phase: "meaning" });
    // Locked in the middle of it: on with the next recording at once, while the phone still lets us.
    document.addEventListener("visibilitychange", locked);
    this.timer = setTimeout(next, MEANING_MS);
    speak(text, {
      lang: meaning.lang,
      rate: slow ? 0.75 : 0.95,
      // A short breath before the next question.
      onEnd: () => {
        if (this.run !== mine) return;
        clearTimeout(this.timer);
        this.timer = setTimeout(next, 800);
      },
    });
  }

  /** Without a recording. Needs the screen on, so it asks the phone for that. */
  private readAloud(index: number, mine: number) {
    const giveUp = () => {
      this.halt();
      this.release();
      this.set({ status: "paused", device: true, silent: true });
    };
    if (!("speechSynthesis" in window)) return giveUp();
    const { question, answer } = this.items[index];
    const { pause, slow } = this.options;
    const rate = slow ? 0.7 : 0.9;
    const wait = (seconds: number, then: () => void) => {
      this.timer = setTimeout(() => this.run === mine && then(), seconds * 1000);
    };
    void this.keepAwake();
    this.set({ status: "playing", phase: "question", device: true });
    speak(question.text, {
      rate,
      onEnd: (failed) => {
        if (this.run !== mine) return;
        // Without this it would run through the whole list in silence.
        if (failed) return giveUp();
        this.set({ phase: "pause" });
        wait(pause, () => {
          this.set({ phase: "answer" });
          speak(answer.text, {
            rate,
            onEnd: (failed) => {
              if (this.run !== mine) return;
              if (failed) return giveUp();
              wait(1.5, () => this.sayMeaning(index, mine));
            },
          });
        });
      },
    });
  }

  private async keepAwake() {
    if (this.lock && !this.lock.released) return;
    const mine = this.run;
    try {
      const lock = (await navigator.wakeLock?.request("screen")) ?? null;
      // Paused or left while the phone was still deciding.
      if (this.run !== mine) return void lock?.release().catch(() => undefined);
      this.lock = lock;
    } catch {
      // Low battery, or a browser without it.
    }
  }
  private release() {
    void this.lock?.release().catch(() => undefined);
    this.lock = null;
  }
}
