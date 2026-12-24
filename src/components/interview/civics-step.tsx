"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { ItemRenderer } from "@/components/exam/items";
import { speak } from "@/components/exam/speech";
import { Button } from "@/components/ui/button";
import { civicsSoFar } from "@/lib/actions/interview";
import type { InterviewEvent } from "@/lib/interview/state";
import type { DeliverableQuestion, QuestionResponse } from "@/types/exam";

async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw Object.assign(new Error(data?.error || "Something went wrong."), { status: res.status });
  return data;
}

type Next = { done: true } | { done: false; question: DeliverableQuestion };
type Answered = {
  correct: boolean | null;
  reveal: { answer: { accepted: string[]; note?: string } } | null;
};

/** One civics question of the interview. Mounted anew for every question. */
export function CivicsStep({
  sessionId,
  resumed,
  said,
  onEvent,
}: {
  sessionId: string | null;
  /** The page was reloaded: the server may have one more answer than we do. */
  resumed: boolean;
  /** What the officer says first. */
  said: string;
  onEvent: (event: InterviewEvent) => void;
}) {
  const [question, setQuestion] = useState<DeliverableQuestion | null>(null);
  const [value, setValue] = useState<QuestionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const loading = useRef(false);
  const session = useRef(sessionId);
  const form = useRef<HTMLFormElement>(null);

  const load = useCallback(async (sync = false) => {
    if (loading.current) return;
    loading.current = true;
    setError(null);
    try {
      if (!session.current) {
        const { sessionId: id } = await api<{ sessionId: string }>("/api/exam/sessions", {
          mode: "practice",
          interview: true,
        });
        session.current = id;
        onEvent({ type: "session", sessionId: id });
      }
      if (sync) {
        const known = await civicsSoFar(session.current);
        // With more answers than here, this step is replaced by the next question.
        if (known) onEvent({ type: "civics-sync", ...known });
      }
      const next = await api<Next>(`/api/exam/sessions/${session.current}/next`);
      if (next.done) {
        onEvent({ type: "civics-over" });
        return;
      }
      setQuestion(next.question);
      speak(`${said} ${next.question.stem}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      loading.current = false;
    }
    // `said` and `onEvent` belong to this question; it is mounted anew for the next one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load(resumed && sessionId !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the question appears
  }, [load]);
  useEffect(() => {
    if (question) form.current?.querySelector("input")?.focus({ preventScroll: true });
  }, [question]);

  async function answer(skip = false) {
    if (!question || question.type !== "short_answer" || sending) return;
    const answers = skip || value?.type !== "short_answer" ? [] : value.answers;
    setSending(true);
    setError(null);
    try {
      const { correct, reveal } = await api<Answered>(`/api/exam/sessions/${session.current}/answer`, {
        questionId: question.id,
        response: { type: "short_answer", answers },
      });
      onEvent({
        type: "civics",
        correct: correct === true,
        missed: correct
          ? undefined
          : {
              questionId: question.id,
              stem: question.stem,
              answers,
              accepted: reveal?.answer.accepted ?? [],
              note: reveal?.answer.note,
              need: question.options.need,
            },
      });
    } catch (err) {
      setSending(false);
      // Answered already, for example when the reply got lost on the way: go on.
      if ((err as { status?: number }).status === 409) {
        setQuestion(null);
        setValue(null);
        void load(true);
        return;
      }
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  if (!question) {
    return error ? (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p className="text-body text-danger">{error}</p>
        <Button type="button" variant="secondary" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    ) : (
      <p role="status" className="flex items-center gap-2 text-body text-muted">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Getting your first question
      </p>
    );
  }

  const blank = value?.type !== "short_answer" || value.answers.every((a) => !a.trim());
  return (
    <form
      ref={form}
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (!blank) void answer();
      }}
    >
      <ItemRenderer question={question} value={value} onChange={setValue} disabled={sending} />
      {error && (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={blank || sending}>
          {sending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Answer
        </Button>
        <Button type="button" variant="ghost" onClick={() => void answer(true)} disabled={sending}>
          I don&apos;t know
        </Button>
      </div>
    </form>
  );
}
