"use client";

import { useId, useState } from "react";
import { DictateButton, HearButton, useCanDictate, useCanSpeak } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { checkReading, checkWriting, type SentenceCheck } from "@/lib/exam/english-test";
import { cn } from "@/lib/utils";

// One sentence of the English test. Used by the practice pages and by the mock interview.

type Props = {
  sentence: string;
  /** Called once per try. `heard` is what the learner said or wrote. */
  onResult: (result: SentenceCheck, heard: string | null) => void;
};

/** The learner reads the sentence out loud. */
export function ReadingTask({ sentence, onResult }: Props) {
  const canDictate = useCanDictate();
  const [error, setError] = useState<string | null>(null);
  // Without a working microphone the learner is the judge.
  const selfCheck = !canDictate || error !== null;

  return (
    <div className="flex flex-col gap-6">
      <p className="text-title-1 text-balance text-foreground">{sentence}</p>
      {canDictate && (
        <div className="flex items-center gap-4">
          <DictateButton
            label="Read it out loud"
            onText={(text) => onResult(checkReading(sentence, text), text)}
            onError={setError}
          />
          <p role="status" className="text-small text-muted">
            {error ??
              "Tap the microphone, then read the question out loud. Your browser may send the recording to its speech service."}
          </p>
        </div>
      )}
      {selfCheck && (
        <div className="flex flex-col gap-3">
          <p className="text-body text-muted">
            {canDictate ? "You can also check yourself." : "Your browser can't listen, so check yourself."} Read it out
            loud. Did you say every important word without long stops?
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" onClick={() => onResult({ passed: true, missing: [] }, null)}>
              Yes, I read it
            </Button>
            <Button type="button" variant="ghost" onClick={() => onResult({ passed: false, missing: [] }, null)}>
              Not yet
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The learner hears the sentence and writes it. */
export function WritingTask({ sentence, onResult }: Props) {
  const id = useId();
  const canSpeak = useCanSpeak();
  const [text, setText] = useState("");
  // Without a voice: look at the sentence first, then write it from memory.
  const [shown, setShown] = useState(true);

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onResult(checkWriting(sentence, text), text.trim());
      }}
    >
      {canSpeak ? (
        <div className="flex flex-wrap gap-x-6">
          <HearButton text={sentence} label="Hear the sentence" />
          <HearButton text={sentence} label="Slower" rate={0.6} />
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <p className="text-body text-muted">
            Your browser can&apos;t read out loud. Read the sentence, hide it, then write it.
          </p>
          {shown && <p className="text-title-3 text-foreground">{sentence}</p>}
          <Button type="button" variant="secondary" size="sm" onClick={() => setShown((s) => !s)}>
            {shown ? "Hide it" : "Show it again"}
          </Button>
        </div>
      )}
      <div>
        <label htmlFor={id} className="mb-2 block text-small font-medium text-foreground">
          Write the sentence
        </label>
        <input
          id={id}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={cn(inputClass, inputBorder(false))}
        />
        <p className="mt-2 text-small text-muted">Small spelling mistakes are fine. Don&apos;t shorten words.</p>
      </div>
      <Button type="submit" disabled={!text.trim()} className="self-start">
        Check
      </Button>
    </form>
  );
}
