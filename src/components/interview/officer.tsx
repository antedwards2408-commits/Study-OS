"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { speak, useCanSpeak } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";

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
function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(KEY, next ? "1" : "0");
  } catch {
    // Private mode: it stays muted until the page closes.
  }
  if (next) window.speechSynthesis?.cancel();
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Turns the officer's voice off and on. Remembered in this browser. */
export function MuteButton() {
  const off = useSyncExternalStore(subscribe, isMuted, () => false);
  const canSpeak = useCanSpeak();
  if (!canSpeak) return null;
  const Icon = off ? VolumeX : Volume2;
  return (
    <button
      type="button"
      aria-pressed={off}
      onClick={() => setMuted(!off)}
      className="press ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-fill"
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      <span className="sr-only">Mute the officer</span>
    </button>
  );
}

/** Longest time the caption waits for the voice. Some browsers never say that it has ended. */
const patience = (text: string) => 2500 + text.length * 90;

/**
 * What the officer says: first the voice, then the words on screen. Mounted anew for everything
 * that is said. Muted, or without a voice, the words are there at once.
 */
export function OfficerLine({
  lead,
  main,
  dictation,
  heard,
  quiet = false,
  takeFocus = true,
}: {
  /** Reply to the last answer, and what introduces the question. */
  lead: string;
  /** The question itself. */
  main?: string;
  /** Spoken but never captioned: the sentence to write down. */
  dictation?: string;
  /** The learner's last answer, as it was heard. */
  heard: string;
  /** The learner is talking: the officer's voice must not get into the recording. */
  quiet?: boolean;
  /** Moves the keyboard and screen readers to what is new. */
  takeFocus?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const off = useSyncExternalStore(subscribe, isMuted, () => false);
  const canSpeak = useCanSpeak();
  const silent = off || !canSpeak;
  const [captioned, setCaptioned] = useState(false);
  const caption = [lead, main].filter(Boolean).join(" ");
  const spoken = [caption, dictation].filter(Boolean).join(" ");
  // Muted once, the words stay, also when the voice comes back on.
  if (silent && !captioned) setCaptioned(true);
  const shown = captioned || silent;

  useEffect(() => {
    if (takeFocus) box.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the officer says something new
  }, []);

  useEffect(() => {
    if (isMuted()) return;
    let current = true;
    const show = () => current && setCaptioned(true);
    speak(spoken, { onEnd: show });
    const timer = setTimeout(show, patience(spoken));
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [spoken]);

  return (
    <div ref={box} tabIndex={-1} className="flex flex-col items-start gap-3 outline-none">
      <p className="text-small font-medium text-muted">Officer Taylor</p>
      <div role="status" className="flex flex-col gap-3">
        {shown ? (
          <>
            {lead && <p className="text-body text-foreground">{lead}</p>}
            {main && <p className="text-title-1 text-balance text-foreground">{main}</p>}
          </>
        ) : (
          <p className="text-body text-muted">Speaking. The words appear in a moment.</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-6">
        {canSpeak && !dictation && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={quiet}
            className="-ml-4 text-brand-text"
            onClick={() => speak(main ?? lead, { rate: 0.8 })}
          >
            <Volume2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            Say it again
          </Button>
        )}
        {!shown && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setCaptioned(true)}>
            Show the words now
          </Button>
        )}
      </div>
      {heard && (
        <p className="text-small wrap-anywhere text-muted">
          We heard you say: <span className="text-foreground">{heard}</span>
        </p>
      )}
    </div>
  );
}
