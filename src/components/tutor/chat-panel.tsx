"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { splitSources } from "@/lib/ai/uscis/sources";
import { sendChatMessage } from "@/lib/actions/chat";
import { useT } from "@/components/i18n/lang-provider";

export interface ChatPanelMessage {
  id?: string;
  role: "user" | "assistant";
  content: string;
}

/** A message, with the official pages it is from as links. */
function MessageText({ content }: { content: string }) {
  const { text, label, pages } = splitSources(content);
  return (
    <>
      <span dir="auto" className="block">
        {text}
      </span>
      {pages.length > 0 && (
        <span className="mt-3 block border-t border-border pt-3 text-small text-muted">
          <span dir="auto" className="block">
            {label}
          </span>
          {pages.map((page) => (
            <a
              key={page.url}
              href={page.url}
              target="_blank"
              rel="noreferrer"
              lang="en"
              dir="ltr"
              className="mt-1 block py-1 text-start text-brand-text underline underline-offset-4"
            >
              {page.name}
            </a>
          ))}
        </span>
      )}
    </>
  );
}

/** Conversation with the tutor. Fills its parent's height. */
export function ChatPanel({
  initialMessages,
  suggestions,
  plan,
  draft = "",
}: {
  initialMessages: ChatPanelMessage[];
  /** One-tap questions. */
  suggestions: readonly string[];
  /** What the learner's plan gives them, in one line. */
  plan: React.ReactNode;
  /** Already in the box, for the learner to send or change. */
  draft?: string;
}) {
  const t = useT();
  const [messages, setMessages] = useState<ChatPanelMessage[]>(initialMessages);
  const [input, setInput] = useState(draft);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; upgrade: boolean } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // New answers can be longer than the panel: show where they begin, not where they end.
  useEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    const last = [...box.querySelectorAll<HTMLElement>("[data-message]")].at(-1);
    if (!last) return;
    box.scrollTop = last.dataset.message === "assistant" ? last.offsetTop - 16 : box.scrollHeight;
  }, [messages, pending]);

  async function send(text = input) {
    const question = text.trim();
    if (!question || pending) return;

    if (text === input) setInput("");
    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setPending(true);

    const result = await sendChatMessage(question).catch(() => ({
      error: "We couldn't reach the tutor. Check your connection.",
      upgrade: false,
    }));
    setPending(false);

    if ("error" in result) {
      // Nothing was saved, so put the question back to send again.
      setError({ message: result.error, upgrade: result.upgrade ?? false });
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
    <section aria-labelledby="tutor-title" className="flex h-full flex-col">
      <h1 id="tutor-title" className="text-title-1 text-foreground">
        {t("Tutor")}
      </h1>

      <div
        ref={scrollRef}
        role="log"
        aria-label={t("Conversation")}
        tabIndex={0}
        className="relative mt-4 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto border-t border-border py-4 focus-visible:-outline-offset-2"
      >
        {messages.length === 0 && (
          <p className="max-w-prose text-body text-muted">
            {t("Ask anything about Form N-400, the interview or the civics test.")}
          </p>
        )}

        {messages.map((m, i) => (
          <div
            key={m.id ?? i}
            data-message={m.role}
            className={cn(
              "whitespace-pre-wrap wrap-anywhere text-body text-foreground",
              m.role === "user" && "max-w-[85%] self-end rounded-2xl bg-fill px-4 py-3",
            )}
          >
            <span className="sr-only">{m.role === "user" ? t("You: ") : t("Tutor: ")}</span>
            <MessageText content={m.content} />
          </div>
        ))}

        {pending && <p className="text-body text-muted">{t("Thinking…")}</p>}
        {messages.at(-1)?.role !== "user" && !pending && (
          <ul className="flex flex-wrap gap-2" aria-label={t("Suggestions")}>
            {suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => {
                    inputRef.current?.focus({ preventScroll: true });
                    void send(s);
                  }}
                  className="press min-h-11 rounded-full border border-border-control px-4 py-2 text-start text-small text-foreground hover:bg-fill"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <p role="alert" className="pb-3 text-small text-danger">
          {t(error.message)}
          {error.upgrade && (
            <>
              {" "}
              <Link href="/pricing" className="text-brand-text underline underline-offset-4">
                {t("Get full access")}
              </Link>
            </>
          )}
        </p>
      )}

      <form
        onSubmit={onSubmit}
        className="flex items-end gap-2 rounded-2xl border border-border-control bg-surface p-1.5 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-offset-2 has-[textarea:focus-visible]:outline-brand-text"
      >
        <textarea
          dir="auto"
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label={t("Your question")}
          maxLength={4000}
          placeholder={t("Ask a question")}
          className="field-sizing-content max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-body text-foreground outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={pending || !input.trim()}
          aria-label={t("Send")}
          className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand hover:bg-brand-hover disabled:bg-fill disabled:text-muted"
        >
          <ArrowUp className="h-5 w-5" strokeWidth={1.5} aria-hidden />
        </button>
      </form>
      <p className="mt-2 text-caption font-normal text-muted">
        {t.rich("{plan} The tutor is AI and can be wrong. Check answers against the official list at uscis.gov. It does not give legal advice.", { plan })}
      </p>
    </section>
  );
}
