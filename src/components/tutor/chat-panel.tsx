"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { sendChatMessage, type ChatScope } from "@/lib/actions/chat";

export interface ChatPanelMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
}

/**
 * Chat UI shared by the material-level and course-level tutor. `scope` decides
 * what gets retrieved and how the turn is persisted; the rest is identical.
 * Fills its parent's height.
 */
export function ChatPanel({
  scope,
  initialMessages,
  title,
  emptyHint,
}: {
  scope: ChatScope;
  initialMessages: ChatPanelMessage[];
  title: string;
  emptyHint: string;
}) {
  const [messages, setMessages] = useState<ChatPanelMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // New answers can be longer than the panel: show where they begin, not where they end.
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    const showLatest = () => {
      const last = [...box.querySelectorAll<HTMLElement>("[data-message]")].at(-1);
      if (!last) return;
      box.scrollTop = last.dataset.message === "assistant" ? last.offsetTop - 16 : box.scrollHeight;
    };
    showLatest();
    // A hidden panel can't scroll: do it once the reader switches to it.
    if (box.clientHeight > 0) return;
    const observer = new ResizeObserver(() => {
      if (box.clientHeight === 0) return;
      showLatest();
      observer.disconnect();
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [messages, pending]);

  async function send() {
    const question = input.trim();
    if (!question || pending) return;

    setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setPending(true);

    const result = await sendChatMessage(scope, question).catch(() => ({
      error: "We couldn't reach the tutor. Check your connection.",
    }));
    setPending(false);

    if ("error" in result) {
      // Nothing was saved, so put the question back to send again.
      setError(result.error);
      setMessages((prev) => prev.slice(0, -1));
      setInput((typed) => typed || question);
      return;
    }
    setMessages((prev) => [...prev, { role: "assistant", content: result.answer }]);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    inputRef.current?.focus(); // the button is about to be disabled
    void send();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    void send();
  }

  return (
    <section aria-label={title} className="flex h-full flex-col">
      <h2 className="text-title-2 text-foreground">{title}</h2>

      <div
        ref={scrollRef}
        role="log"
        aria-label="Conversation"
        tabIndex={0}
        className="relative mt-4 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto border-t border-border py-4 focus-visible:-outline-offset-2"
      >
        {messages.length === 0 && <p className="max-w-prose text-body text-muted">{emptyHint}</p>}

        {messages.map((m, i) => (
          <div
            key={m.id ?? i}
            data-message={m.role}
            className={cn(
              "whitespace-pre-wrap wrap-anywhere text-body text-foreground",
              m.role === "user" && "max-w-[85%] self-end rounded-2xl bg-fill px-4 py-3",
            )}
          >
            <span className="sr-only">{m.role === "user" ? "You: " : "Tutor: "}</span>
            {m.content}
          </div>
        ))}

        {pending && <p className="text-body text-muted">Thinking…</p>}
      </div>

      {error && (
        <p role="alert" className="pb-3 text-small text-danger">
          {error}
        </p>
      )}

      <form
        onSubmit={onSubmit}
        className="flex items-end gap-2 rounded-2xl border border-border-control bg-surface p-1.5 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-brand-text"
      >
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Your question"
          maxLength={4000}
          placeholder="Ask a question"
          className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-body text-foreground outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={pending || !input.trim()}
          aria-label="Send"
          className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-hover disabled:bg-fill disabled:text-muted"
        >
          <ArrowUp className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </button>
      </form>
      <p className="mt-2 text-caption font-normal text-muted">
        The tutor is AI and can be wrong. Check anything important in your course text.
      </p>
    </section>
  );
}
