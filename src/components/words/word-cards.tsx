"use client";

import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, RotateCcw } from "lucide-react";
import { Meaning } from "@/components/exam/help-language";
import { HearButton } from "@/components/exam/speech";
import { useT } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { saveWord } from "@/lib/actions/words";
import { WORD_DECKS, type WordCard, type WordDeck } from "@/lib/exam/words";
import { cn } from "@/lib/utils";

/** Words to go through: the ones not known yet, or all of them once every word is known. */
const toStudy = (deck: WordDeck, known: ReadonlySet<string>): string[] => {
  const open = deck.cards.filter((c) => !known.has(c.word));
  return (open.length > 0 ? open : deck.cards).map((c) => c.word);
};

/** Three decks, one card at a time, and the list of the deck underneath. */
export function WordCards({ initialKnown }: { initialKnown: string[] }) {
  const t = useT();
  const [known, setKnown] = useState<ReadonlySet<string>>(() => new Set(initialKnown));
  const [deckId, setDeckId] = useState<WordDeck["id"]>(WORD_DECKS[0].id);
  const deck = WORD_DECKS.find((d) => d.id === deckId) ?? WORD_DECKS[0];
  const [queue, setQueue] = useState(() => toStudy(deck, known));
  const [open, setOpen] = useState(false);
  /** Goes up with every new card. After an answer the new card takes the focus: the button pressed is gone. */
  const [turn, setTurn] = useState({ number: 0, focus: false });
  const [unsaved, setUnsaved] = useState(false);
  const count = (d: WordDeck) => d.cards.filter((c) => known.has(c.word)).length;

  const card = deck.cards.find((c) => c.word === queue[0]);

  function show(words: string[], focus: boolean) {
    setQueue(words);
    setOpen(false);
    setTurn((before) => ({ number: before.number + 1, focus }));
  }

  function choose(next: WordDeck) {
    setDeckId(next.id);
    show(toStudy(next, known), false);
  }

  function answer(word: string, isKnown: boolean) {
    setKnown((before) => {
      const after = new Set(before);
      if (isKnown) after.add(word);
      else after.delete(word);
      return after;
    });
    // A word to study again comes back at the end of the round.
    show(isKnown ? queue.slice(1) : [...queue.slice(1), word], true);
    saveWord(word, isKnown)
      .then((ok) => setUnsaved(!ok))
      .catch(() => setUnsaved(true));
  }

  return (
    <div className="flex flex-col gap-12">
      <div>
        <div role="group" aria-label={t("Word groups")} className="grid gap-2 sm:grid-cols-3">
          {WORD_DECKS.map((d) => {
            const active = d.id === deckId;
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                onClick={() => choose(d)}
                className={cn(
                  "press flex min-h-11 items-center justify-between gap-3 rounded-xl border px-4 py-2 text-start sm:block sm:py-3",
                  active ? "border-brand bg-brand-soft" : "border-border-control bg-surface hover:border-muted",
                )}
              >
                <span className="block text-body font-medium text-foreground">{t(d.name)}</span>
                <span className="block shrink-0 text-small text-muted sm:mt-1">
                  {t("{known} of {count} known", { known: count(d), count: d.cards.length })}
                </span>
              </button>
            );
          })}
        </div>

        <Card className="mt-6 max-w-[720px] sm:p-8">
          <ProgressBar value={(count(deck) / deck.cards.length) * 100} label={t("Words you know in this group")} />
          {card ? (
            <Flashcard
              // A new card each time, also when the same word comes straight back.
              key={turn.number}
              focus={turn.focus}
              card={card}
              open={open}
              left={queue.length}
              onOpen={() => setOpen(true)}
              onAnswer={(isKnown) => answer(card.word, isKnown)}
            />
          ) : (
            <Finished
              deck={deck}
              onRestart={() => show(deck.cards.map((c) => c.word), true)}
              next={WORD_DECKS.find((d) => d.id !== deck.id && count(d) < d.cards.length)}
              onNext={(d) => {
                setDeckId(d.id);
                show(toStudy(d, known), true);
              }}
            />
          )}
        </Card>
        <p aria-live="polite" className="mt-3 min-h-5 text-small text-muted">
          {unsaved && t("We couldn't save your progress just now. You can go on studying.")}
        </p>
      </div>

      <section aria-labelledby="word-list" className="max-w-[720px]">
        <h2 id="word-list" className="text-title-2 text-foreground">
          {t("All words in this group")}
        </h2>
        <dl className="mt-4 border-b border-border">
          {deck.cards.map((c) => (
            <div key={c.word} className="grid gap-1 border-t border-border py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
              <dt className="flex items-start gap-2 text-body font-medium text-foreground">
                <span lang="en" dir="ltr">
                  {c.word}
                </span>
                {known.has(c.word) && (
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={1.5} role="img" aria-label={t("Known")} />
                )}
              </dt>
              <dd className="text-body text-muted">
                <WordMeaning text={c.meaning} />
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

/** The official English meaning, and ours in the reader's language under it. */
function WordMeaning({ text, className }: { text: string; className?: string }) {
  const t = useT();
  const translated = t(text);
  return (
    <>
      <span lang="en" dir="ltr" className={cn("block", className)}>
        {text}
      </span>
      {translated !== text && <span className="mt-1 block text-foreground">{translated}</span>}
    </>
  );
}

function Flashcard({
  card,
  focus,
  open,
  left,
  onOpen,
  onAnswer,
}: {
  card: WordCard;
  focus: boolean;
  open: boolean;
  left: number;
  onOpen: () => void;
  onAnswer: (known: boolean) => void;
}) {
  const t = useT();
  const word = useRef<HTMLHeadingElement>(null);
  const meaning = useRef<HTMLDivElement>(null);
  // Keyboard and screen reader users go on from the new card, and from the meaning once it shows.
  useEffect(() => {
    if (focus) word.current?.focus();
  }, [focus]);
  useEffect(() => {
    if (open) meaning.current?.focus();
  }, [open]);

  // Form N-400 explains some words in brackets right in the question. Those wait for the meaning.
  const givesAway = card.example.includes(`(${card.meaning})`);
  const example = (
    <p lang="en" dir="ltr" className="mt-4 text-reading text-muted">
      “{card.example}”
    </p>
  );

  return (
    <div className="flex min-h-80 flex-col">
      <p className="mt-4 text-small text-muted">
        {left === 1 ? t("Last word in this round") : t("{count} words left in this round", { count: left })}
      </p>
      <h2 ref={word} tabIndex={-1} lang="en" dir="ltr" className="mt-6 text-title-1 text-balance text-foreground outline-none">
        {card.word}
      </h2>
      <div className="mt-2">
        <HearButton text={card.word} label={t("Hear the word")} />
      </div>
      {!givesAway && example}
      {open && (
        <div ref={meaning} tabIndex={-1} className="enter mt-6 border-t border-border pt-6 text-reading outline-none">
          <p className="text-small text-muted">{t("Meaning")}</p>
          <div className="mt-1">
            <WordMeaning text={card.meaning} className="font-medium text-foreground" />
          </div>
          {givesAway && example}
          <Meaning text={card.example} source={false} className="mt-4" />
        </div>
      )}
      <div className="mt-auto flex flex-wrap gap-3 pt-8">
        {open ? (
          <>
            <Button type="button" onClick={() => onAnswer(true)}>
              <Check className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              {t("I know it")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => onAnswer(false)}>
              <RotateCcw className="h-5 w-5" strokeWidth={1.5} aria-hidden />
              {t("Study again")}
            </Button>
          </>
        ) : (
          <Button type="button" onClick={onOpen}>
            {t("Show the meaning")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Finished({
  deck,
  onRestart,
  next,
  onNext,
}: {
  deck: WordDeck;
  onRestart: () => void;
  next?: WordDeck;
  onNext: (deck: WordDeck) => void;
}) {
  const t = useT();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <div className="flex min-h-80 flex-col items-start justify-center py-8">
      <CheckCircle2 className="play-pick h-6 w-6 text-success" strokeWidth={1.5} aria-hidden />
      <h2 ref={title} tabIndex={-1} className="mt-4 text-title-2 text-foreground outline-none">
        {t("You know all {count} words in “{name}”", { count: deck.cards.length, name: t(deck.name) })}
      </h2>
      <div className="mt-6 flex flex-wrap gap-3">
        {next && (
          <Button type="button" onClick={() => onNext(next)}>
            {t("Go on with “{name}”", { name: t(next.name) })}
          </Button>
        )}
        <Button type="button" variant={next ? "secondary" : "primary"} onClick={onRestart}>
          {t("Start again")}
        </Button>
      </div>
    </div>
  );
}
