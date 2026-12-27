"use client";

import { useId, useState, type ReactNode } from "react";
import { ArrowUp, Loader2, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { MAX_SECONDS, type Recorder } from "./recorder";
import { SoundLevel } from "./sound-level";
import { stopOfficer } from "./voice";
import { useT } from "@/components/i18n/lang-provider";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The learner's turn: tap to record, tap to send. Typing is always possible. */
export function AnswerPanel({
  busy,
  error,
  recorder,
  typed,
  onTyped,
  onText,
  onSkip,
  typing,
  canRecord,
}: {
  /** Whether this browser can take a spoken answer. */
  canRecord: boolean;
  /** The officer is listening to the answer or thinking about it. */
  busy: boolean;
  error: string | null;
  recorder: Recorder;
  /** Typing instead of talking. Stays that way for the next questions. */
  typed: boolean;
  onTyped: (typed: boolean) => void;
  onText: (text: string) => void;
  onSkip?: () => void;
  /** Shown instead of the text box when the answer can't be typed. */
  typing?: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const [text, setText] = useState("");
  const { status, seconds, stream, start, stop, cancel } = recorder;
  const recording = status === "recording";
  const showTyping = typed || !canRecord;

  return (
    <div className="flex flex-col gap-6">
      {!showTyping && (
        <div className="flex flex-col items-center gap-4 border-t border-border pt-8 text-center">
          <div className="relative">
            {recording && stream && <SoundLevel stream={stream} />}
            <button
              type="button"
              disabled={busy || status === "starting"}
              onClick={() => {
                if (recording) return stop();
                // The officer stops talking when the learner starts.
                stopOfficer();
                start();
              }}
              className={cn(
                "press relative inline-flex h-24 w-24 items-center justify-center rounded-full disabled:pointer-events-none disabled:opacity-50",
                recording ? "bg-danger text-background" : "bg-brand text-on-brand hover:bg-brand-hover",
              )}
            >
              {busy || status === "starting" ? (
                <Loader2 className="h-9 w-9 animate-spin" strokeWidth={1.5} aria-hidden />
              ) : recording ? (
                <ArrowUp className="h-9 w-9" strokeWidth={1.5} aria-hidden />
              ) : (
                <Mic className="h-9 w-9" strokeWidth={1.5} aria-hidden />
              )}
              <span className="sr-only">{recording ? t("Tap to send") : t("Tap to record")}</span>
            </button>
          </div>
          <div role="status" aria-live="polite">
            <p className="text-title-3 text-foreground">
              {busy
                ? t("The officer is listening to your answer")
                : recording
                  ? t("Recording. Tap to send")
                  : status === "starting"
                    ? t("Turning the microphone on")
                    : t("Tap to record")}
            </p>
          </div>
          {recording && (
            <p className="font-mono text-small tabular-nums text-muted" aria-hidden>
              {clock(seconds)} / {clock(MAX_SECONDS)}
            </p>
          )}
        </div>
      )}

      {showTyping &&
        (typing ?? (
          <form
            className="flex flex-col gap-4 border-t border-border pt-8"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim() && !busy) onText(text.trim());
            }}
          >
            <div>
              <label htmlFor={id} className="mb-2 block text-small font-medium text-foreground">
                {t("Your answer")}
              </label>
              <input
                lang="en"
                id={id}
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                readOnly={busy}
                maxLength={500}
                autoComplete="off"
                autoFocus={typed}
                className={cn(inputClass, inputBorder(false))}
              />
            </div>
            <Button type="submit" disabled={!text.trim() || busy} className="self-start">
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {t("Send")}
            </Button>
          </form>
        ))}

      {error && status === "idle" && (
        <p role="alert" className={cn("text-small text-danger", !showTyping && "text-center")}>
          {t(error)}
        </p>
      )}

      {!recording && (
        <div className={cn("flex flex-wrap gap-2", !showTyping && "justify-center")}>
          {canRecord && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                cancel();
                onTyped(!typed);
              }}
            >
              {typed ? t("Use the microphone") : typing ? t("My microphone doesn’t work") : t("Type instead")}
            </Button>
          )}
          {onSkip && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                cancel();
                onSkip();
              }}
            >
              {t("I don't know")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
