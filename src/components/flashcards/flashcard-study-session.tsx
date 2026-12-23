"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { FocusMessage, Key, exitClass } from "@/components/exam/session-chrome";
import { Button, LinkButton } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { recordFlashcardReview } from "@/lib/actions/flashcards";
import type { Difficulty } from "@/types/database";

export interface StudyCard {
  id: string;
  question: string;
  answer: string;
  difficulty: Difficulty;
  topicName: string | null;
}

const ANSWERS = [
  { known: false, key: "1", label: "Didn't know" },
  { known: true, key: "2", label: "Knew it" },
];

/** One card at a time, full screen: recall it, show the answer, say if you knew it. */
export function FlashcardStudySession({
  courseId,
  cards: loadedCards,
}: {
  courseId: string;
  cards: StudyCard[];
}) {
  // Recording an answer can refresh the route; keep the deck and position steady.
  const [cards] = useState(loadedCards);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [known, setKnown] = useState(0);
  const [unsaved, setUnsaved] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isPending, startTransition] = useTransition();
  const cardRef = useRef<HTMLDivElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const revealedAt = useRef(0);

  const total = cards.length;
  const current = cards[index];
  const exitHref = `/courses/${courseId}/flashcards`;

  const answer = useCallback(
    (didKnow: boolean) => {
      if (isPending || !revealed || finished) return;
      // The answer buttons replace "Show answer" in place: a double tap must not mark the card.
      if (performance.now() - revealedAt.current < 400) return;
      startTransition(async () => {
        try {
          await recordFlashcardReview(current.id, didKnow);
        } catch {
          // Don't stop the session for it; the end screen says what wasn't saved.
          setUnsaved((n) => n + 1);
        }
        if (didKnow) setKnown((n) => n + 1);
        if (index + 1 >= total) {
          setFinished(true);
        } else {
          setIndex(index + 1);
          setRevealed(false);
        }
      });
    },
    [current, finished, index, isPending, revealed, total],
  );

  function reveal() {
    revealedAt.current = performance.now();
    setRevealed(true);
  }

  function restart() {
    setIndex(0);
    setRevealed(false);
    setKnown(0);
    setUnsaved(0);
    setFinished(false);
  }

  // Take screen readers to each new card, and to its answer once shown.
  const shown = useRef("0-false-false");
  useEffect(() => {
    const now = `${index}-${revealed}-${finished}`;
    if (shown.current === now) return;
    shown.current = now;
    if (revealed && !finished) {
      answerRef.current?.focus();
    } else {
      window.scrollTo(0, 0);
      cardRef.current?.focus({ preventScroll: true });
    }
  }, [index, revealed, finished]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || finished || total === 0) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        if ((e.target as HTMLElement | null)?.closest("button, a")) return; // focused controls handle it
        e.preventDefault();
        reveal();
      } else if (revealed) {
        const choice = ANSWERS.find((a) => a.key === e.key);
        if (choice) answer(choice.known);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, finished, revealed, total]);

  const position = `Card ${index + 1} of ${total}`;
  const header = (
    <header className="bar sticky top-0 z-30 border-b border-border">
      <div className="page flex h-14 items-center gap-2">
        <Link href={exitHref} className={exitClass}>
          <X className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          <span className="sr-only">Exit flashcards</span>
        </Link>
        <h1 className="truncate text-small tabular-nums text-foreground">
          {total === 0 || finished ? "Flashcards" : position}
        </h1>
      </div>
      {total > 0 && (
        <ProgressBar
          value={((finished ? total : index) / total) * 100}
          label="Cards done"
          className="absolute inset-x-0 -bottom-px rounded-none"
        />
      )}
    </header>
  );

  if (total === 0) {
    return (
      <>
        {header}
        <FocusMessage
          title="No cards here yet"
          action={<LinkButton href={exitHref}>Back to flashcards</LinkButton>}
        >
          Make some from one of your materials first.
        </FocusMessage>
      </>
    );
  }

  if (finished) {
    return (
      <>
        {header}
        <FocusMessage
          ref={cardRef}
          title={`You knew ${known} of ${total}`}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <LinkButton href={exitHref}>Back to flashcards</LinkButton>
              <Button variant="secondary" onClick={restart}>
                Go again
              </Button>
            </div>
          }
        >
          {unsaved > 0
            ? `${unsaved} ${unsaved === 1 ? "answer wasn't" : "answers weren't"} saved, so your progress will miss ${unsaved === 1 ? "it" : "them"}.`
            : known === total
              ? "Come back in a few days to check they've stuck."
              : "Go through them again while the answers are fresh."}
        </FocusMessage>
      </>
    );
  }

  const notes = [current.topicName, current.difficulty].filter(Boolean).join(", ");

  return (
    <>
      {header}

      <main className="page flex flex-1 flex-col py-6 md:py-12">
        <div
          ref={cardRef}
          tabIndex={-1}
          role="group"
          aria-label={position}
          className="mx-auto flex w-full max-w-[720px] flex-1 flex-col rounded-2xl border border-border bg-surface p-6 outline-none md:min-h-[480px] md:flex-none md:p-12"
        >
          <p className="text-small text-muted first-letter:uppercase">{notes}</p>
          <div className="my-auto py-8">
            <p className="text-title-2 whitespace-pre-line wrap-anywhere text-foreground">{current.question}</p>
            {revealed && (
              <div
                ref={answerRef}
                tabIndex={-1}
                className="enter-fade mt-8 scroll-mt-24 border-t border-border pt-8 outline-none"
              >
                <span className="sr-only">Answer: </span>
                <p className="max-w-[68ch] text-reading whitespace-pre-line wrap-anywhere text-foreground">
                  {current.answer}
                </p>
              </div>
            )}
          </div>
        </div>
      </main>

      <div
        data-bottom-bar
        className="bar sticky bottom-0 z-20 border-t border-border pb-[env(safe-area-inset-bottom)]"
      >
        <div className="page">
          <div className="mx-auto flex min-h-18 w-full max-w-[720px] items-center gap-3 py-3">
            {revealed ? (
              ANSWERS.map((a) => (
                <Button
                  key={a.key}
                  variant="secondary"
                  className="flex-1"
                  disabled={isPending}
                  onClick={() => answer(a.known)}
                >
                  {a.label}
                  <Key className="hidden md:pointer-fine:inline">{a.key}</Key>
                </Button>
              ))
            ) : (
              <>
                <p className="mr-auto hidden text-small text-muted md:pointer-fine:block">
                  <Key>Enter</Key> show answer
                </p>
                <Button onClick={reveal} className="w-full sm:w-auto">
                  Show answer
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
