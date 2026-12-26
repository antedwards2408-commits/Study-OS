"use client";

import { useId, useState } from "react";
import { Meaning, QuestionHelp } from "@/components/exam/help-language";
import { DictateButton, HearButton, useCanDictate, useCanSpeak, type Voice } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { checkReading, checkWriting, type SentenceCheck } from "@/lib/exam/english-test";
import { cn } from "@/lib/utils";
import { useT } from "@/components/i18n/lang-provider";

// One sentence of the English test. Used by the practice pages and by the mock interview.

type Props = {
  sentence: string;
  /** Called once per try. `heard` is what the learner said or wrote. */
  onResult: (result: SentenceCheck, heard: string | null) => void;
};

/** The learner reads the sentence out loud. */
export function ReadingTask({ sentence, onResult }: Props) {
  const t = useT();
  const canDictate = useCanDictate();
  const [error, setError] = useState<string | null>(null);
  // Without a working microphone the learner is the judge.
  const selfCheck = !canDictate || error !== null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p lang="en" className="text-title-1 text-balance text-foreground">{sentence}</p>
        <div className="mt-2 flex flex-wrap gap-x-6">
          <QuestionHelp text={sentence} />
        </div>
      </div>
      {canDictate && (
        <div className="flex items-center gap-4">
          <DictateButton
            label={t("Read it out loud")}
            onText={(text) => onResult(checkReading(sentence, text), text)}
            onError={setError}
          />
          <p role="status" className="text-small text-muted">
            {error
              ? t(error)
              : t("Tap the microphone, then read the question out loud. Your browser may send the recording to its speech service.")}
          </p>
        </div>
      )}
      {selfCheck && (
        <div className="flex flex-col gap-3">
          <p className="text-body text-muted">
            {canDictate ? t("You can also check yourself.") : t("Your browser can't listen, so check yourself.")}{" "}
            {t("Read it out loud. Did you say every important word without long stops?")}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="secondary" onClick={() => onResult({ passed: true, missing: [] }, null)}>
              {t("Yes, I read it")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => onResult({ passed: false, missing: [] }, null)}>
              {t("Not yet")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The learner hears the sentence and writes it. */
export function WritingTask({
  sentence,
  onResult,
  onPeek,
  voice,
}: Props & { /** Looked at the sentence. */ onPeek?: () => void; /** Who reads it out. */ voice?: Voice }) {
  const t = useT();
  const id = useId();
  const canSpeak = useCanSpeak();
  const [text, setText] = useState("");
  // Without a voice, or when it can't be understood: look at the sentence, then write it from memory.
  const [shown, setShown] = useState(false);

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() && !shown) onResult(checkWriting(sentence, text), text.trim());
      }}
    >
      <div className="flex flex-col items-start gap-3">
        {canSpeak && (
          <div className="flex flex-wrap gap-x-6">
            <HearButton text={sentence} label={t("Hear the sentence")} voice={voice} />
            <HearButton text={sentence} label={t("Slower")} rate={0.6} voice={voice} />
          </div>
        )}
        {shown && (
          <div>
            <p lang="en" className="text-title-3 text-foreground">{sentence}</p>
            <Meaning text={sentence} className="mt-2" />
          </div>
        )}
        <Button
          type="button"
          variant={canSpeak ? "ghost" : "secondary"}
          size="sm"
          className={canSpeak ? "-ms-4 text-brand-text" : undefined}
          onClick={() => {
            if (!shown) onPeek?.();
            setShown(!shown);
          }}
        >
          {shown ? t("Hide it and write") : canSpeak ? t("I can’t understand it, show me") : t("Show the sentence")}
        </Button>
      </div>
      <div>
        <label htmlFor={id} className="mb-2 block text-small font-medium text-foreground">
          {t("Write the sentence")}
        </label>
        <input
          lang="en"
          id={id}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={shown}
          maxLength={300}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={cn(inputClass, inputBorder(false), "disabled:opacity-50")}
        />
        <p className="mt-2 text-small text-muted">{t("Small spelling mistakes are fine. Don't shorten words.")}</p>
      </div>
      <Button type="submit" disabled={!text.trim() || shown} className="self-start">
        {onPeek ? t("Send") : t("Check")}
      </Button>
    </form>
  );
}
