"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { DictateButton, useCanDictate } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { answerOfficer } from "@/lib/actions/interview";
import { asksForHelp, asksToRepeat, isPlainYesNo, type SpeakingQuestion } from "@/lib/interview/script";
import { cn } from "@/lib/utils";

const AFTER: Record<string, string> = { greeting: "Good, thank you.", oath: "Thank you. Please take a seat." };
const thanks = (id: string) => AFTER[id] ?? "Thank you.";

/** One question about the learner or their form. The answer lives only in this component. */
export function SpeakingStep({
  question,
  onRepeat,
  onReply,
}: {
  question: SpeakingQuestion;
  /** Asked to hear it again. */
  onRepeat: () => void;
  onReply: (reply: { clear: boolean; reply: string; unchecked?: boolean }) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const canDictate = useCanDictate();
  const [text, setText] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
  }, []);

  async function answer() {
    const said = text.trim();
    if (!said || thinking) return;
    if (asksToRepeat(said)) {
      setText("");
      onRepeat();
      return;
    }
    const lost = asksForHelp(said);
    if (question.yesNo && !lost && isPlainYesNo(said)) {
      onReply({ clear: true, reply: thanks(question.id) });
      return;
    }
    setThinking(true);
    const reply = await answerOfficer(question.id, said).catch(() => null);
    setThinking(false);
    // Clear answers get a fixed reply, so nothing about the learner comes back in the officer's words.
    if (reply?.clear) onReply({ clear: true, reply: thanks(question.id) });
    else if (reply) onReply(reply);
    // Without the AI the interview goes on. The result says how many answers nobody checked.
    else if (lost) onReply({ clear: false, reply: `Let me say that again. ${question.text}` });
    else onReply({ clear: true, reply: thanks(question.id), unchecked: true });
    setText("");
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void answer();
      }}
    >
      <div>
        <label htmlFor={id} className="mb-2 block text-small font-medium text-foreground">
          Your answer
        </label>
        <div className="flex gap-2">
          <input
            ref={input}
            id={id}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            readOnly={thinking}
            maxLength={500}
            autoComplete="off"
            className={cn(inputClass, inputBorder(false))}
          />
          <DictateButton label="Your answer" disabled={thinking} onText={setText} onError={setError} />
        </div>
        <p role="status" className="mt-2 text-small text-muted">
          {error ??
            (canDictate
              ? "Say it or type it. You can use made-up details, and you can ask the officer to repeat or explain."
              : "You can use made-up details, and you can ask the officer to repeat or explain.")}
        </p>
      </div>
      <Button type="submit" disabled={!text.trim() || thinking} className="self-start">
        {thinking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Answer
      </Button>
    </form>
  );
}
