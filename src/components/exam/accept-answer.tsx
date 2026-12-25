"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/components/i18n/lang-provider";

/** Asks the server to count the learner's answer to one question as correct. */
export async function postAccept(sessionId: string, questionId: string): Promise<void> {
  const res = await fetch(`/api/exam/sessions/${sessionId}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questionId }),
  });
  if (!res.ok) throw new Error(`accept ${res.status}`);
}

/** For a right answer in other words, which the check can miss. The learner decides. */
export function AcceptAnswer({
  selfCheck = false,
  onAccept,
}: {
  /** The official list has no fixed answer to compare with. */
  selfCheck?: boolean;
  onAccept: () => Promise<void>;
}) {
  const t = useT();
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  async function accept() {
    setState("saving");
    try {
      await onAccept();
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 border-t border-border pt-4">
      <p className="text-small text-muted">
        {selfCheck
          ? t("Look up the answer for where you live. Was yours right?")
          : t("Did you mean the same thing in other words? Then count it.")}
      </p>
      <Button type="button" variant="secondary" size="sm" onClick={accept} disabled={state === "saving"}>
        {state === "saving" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {selfCheck ? t("Mine was right") : t("Count mine as correct")}
      </Button>
      {state === "error" && (
        <p role="alert" className="text-small text-danger">
          {t("That didn't save. Try again.")}
        </p>
      )}
    </div>
  );
}
