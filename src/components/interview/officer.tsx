"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { useCanSpeak } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { textOf, type Line } from "@/lib/interview/lines";
import { LOAD_MS, isMuted, officerSays, setMuted, useMuted } from "./voice";
import { useT } from "@/components/i18n/lang-provider";

/** Turns the officer's voice off and on. Remembered in this browser. */
export function MuteButton() {
  const t = useT();
  const off = useMuted();
  const canSpeak = useCanSpeak();
  if (!canSpeak) return null;
  const Icon = off ? VolumeX : Volume2;
  return (
    <button
      type="button"
      aria-pressed={off}
      onClick={() => setMuted(!off)}
      className="press ms-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-fill"
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      <span className="sr-only">{t("Mute the officer")}</span>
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
  lead: Line[];
  /** The question itself. */
  main?: Line;
  /** Spoken but never captioned: the sentence to write down. */
  dictation?: Line;
  /** The learner's last answer, as it was heard. */
  heard: string;
  /** The learner is talking: the officer's voice must not get into the recording. */
  quiet?: boolean;
  /** Moves the keyboard and screen readers to what is new. */
  takeFocus?: boolean;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const off = useMuted();
  const canSpeak = useCanSpeak();
  const silent = off || !canSpeak;
  const [captioned, setCaptioned] = useState(false);
  const words = textOf(lead);
  const spoken = [...lead, main, dictation].filter((l) => l !== undefined);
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
    const wait = patience(textOf(spoken));
    let timer = setTimeout(show, LOAD_MS + wait);
    officerSays(spoken, {
      onStart: () => {
        clearTimeout(timer);
        timer = setTimeout(show, wait);
      },
      onEnd: show,
    });
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once: this is mounted anew for everything that is said
  }, []);

  return (
    <div ref={box} tabIndex={-1} className="flex flex-col items-start gap-3 outline-none">
      <p className="text-small font-medium text-muted">{t("Officer Taylor")}</p>
      <div role="status" lang={shown ? "en" : undefined} className="flex flex-col gap-3">
        {shown ? (
          <>
            {words && <p className="text-body text-foreground">{words}</p>}
            {main && <p className="text-title-1 text-balance text-foreground">{main.text}</p>}
          </>
        ) : (
          <p className="text-body text-muted">{t("Speaking. The words appear in a moment.")}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-6">
        {canSpeak && !dictation && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={quiet}
            className="-ms-4 text-brand-text"
            onClick={() => officerSays(main ? [main] : lead, { pace: "slow" })}
          >
            <Volume2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            {t("Say it again")}
          </Button>
        )}
        {!shown && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setCaptioned(true)}>
            {t("Show the words now")}
          </Button>
        )}
      </div>
      {heard && (
        <p className="text-small wrap-anywhere text-muted">
          {t.rich("We heard you say: {value}", { value: <span className="text-foreground">{heard}</span> })}
        </p>
      )}
    </div>
  );
}
