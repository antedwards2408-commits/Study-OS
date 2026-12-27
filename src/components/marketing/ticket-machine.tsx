"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { HearButton } from "@/components/exam/speech";
import { useT } from "@/components/i18n/lang-provider";
import { Button, LinkButton } from "@/components/ui/button";
import { TicketStub } from "@/components/ui/ticket";
import machineWall from "@/images/room/machine-wall.webp";
import machineWood from "@/images/room/machine-wood.webp";
import { freeDaysOn, lastFreeDay } from "@/lib/billing/free-days";
import { CIVICS_2025 } from "@/lib/exam/civics";
import { countMatches } from "@/lib/exam/short-answer";
import type { TicketQuestion } from "@/lib/exam/tickets";
import { cn } from "@/lib/utils";

/** Tickets in one round. */
const ROUND = 5;

/** A pulled ticket. `said` is null until it is answered. */
type Pulled = { question: TicketQuestion; said: string | null };

type Round = {
  /** Where the machine is in the list of questions. */
  next: number;
  hand: Pulled[];
  /** The score of the five is on screen. */
  done: boolean;
};

const isRight = ({ question, said }: Pulled) =>
  said !== null && countMatches(question.accepted, [said]) >= question.need;

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The take-a-number machine on the wall, and the officer under it. Every ticket is an official
 * question: pull one and the officer asks it. Nothing is saved.
 */
export function TicketMachine({
  questions,
  children,
}: {
  questions: TicketQuestion[];
  /** The wall the machine hangs on. */
  children: ReactNode;
}) {
  const t = useT();
  const [{ next, hand, done }, setRound] = useState<Round>({
    next: 1,
    hand: [{ question: questions[0], said: null }],
    done: false,
  });
  const [draft, setDraft] = useState("");
  const paper = useRef<HTMLDivElement>(null);
  const stubs = useRef<HTMLOListElement>(null);
  const busy = useRef(false);
  const waiting = questions[next % questions.length];

  const current = hand[hand.length - 1];
  const asked = current.said === null;
  const full = hand.length === ROUND && !asked;

  // ---- focus: after an answer or a new ticket, the keyboard is where it goes on ----
  const action = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [moves, setMoves] = useState(0);
  useEffect(() => {
    if (moves === 0) return;
    // On a phone the keyboard would cover the question.
    if (input.current) {
      if (window.matchMedia("(pointer: fine)").matches) input.current.focus({ preventScroll: true });
    } else action.current?.focus({ preventScroll: true });
  }, [moves]);

  // Once, the paper nods: it can be pulled.
  useEffect(() => {
    if (calm()) return;
    const timer = setTimeout(() => {
      if (busy.current) return;
      paper.current?.animate(
        [{ transform: "none" }, { transform: "translateY(16%)" }, { transform: "none" }],
        { duration: 620, easing: "ease-in-out" },
      );
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  function answer() {
    setRound((r) => ({ ...r, hand: r.hand.map((p) => (p === current ? { ...p, said: draft.trim() } : p)) }));
    setDraft("");
    setMoves((n) => n + 1);
  }

  /** The ticket tears off, flies to its place, and the officer reads the question. */
  async function pull() {
    const sheet = paper.current;
    if (busy.current || !sheet) return;
    busy.current = true;
    // A ticket that wasn't answered goes back; after five a new round starts.
    const kept = done || full ? [] : hand.filter((p) => p.said !== null);
    const from = sheet.getBoundingClientRect();
    const to = stubs.current?.children[kept.length]?.getBoundingClientRect();
    if (to && !calm() && to.top < window.innerHeight && from.bottom > 0) await fly(sheet, from, to);
    flushSync(() => {
      setRound({ next: next + 1, hand: [...kept, { question: waiting, said: null }], done: false });
      setDraft("");
      setMoves((n) => n + 1);
    });
    sheet.style.opacity = "";
    sheet.style.removeProperty("--y");
    if (!calm())
      sheet.animate(
        [{ transform: "translateY(-88%)" }, { transform: "translateY(4%)", offset: 0.8 }, { transform: "none" }],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    busy.current = false;
  }

  // ---- dragging the paper down ----
  const drag = useRef<{ from: number | null; moved: number }>({ from: null, moved: 0 });
  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (busy.current || e.button !== 0) return;
    drag.current = { from: e.clientY, moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const { from } = drag.current;
    const sheet = paper.current;
    if (from === null || !sheet) return;
    const height = sheet.offsetHeight;
    const moved = Math.max(0, e.clientY - from);
    drag.current.moved = moved;
    sheet.style.setProperty("--y", `${Math.min(moved, height * 0.34)}px`);
    if (moved > height * 0.62) {
      drag.current.from = null;
      void pull();
    }
  };
  const onPointerUp = () => {
    if (drag.current.from === null) return;
    drag.current.from = null;
    paper.current?.style.removeProperty("--y");
  };
  // A tap or the keyboard. After a drag the browser sends a click too.
  const onClick = () => {
    const dragged = drag.current.moved > 5;
    drag.current.moved = 0;
    if (!dragged) void pull();
  };

  const right = hand.filter(isRight).length;
  const line = done
    ? t("That was five. You had {score} right.", { score: right })
    : isRight(current)
      ? t("That's right.")
      : t("Not quite. Let's look at it.");

  return (
    <>
      <div className="sign">
        {children}
        <div className="machine">
          <div ref={paper} className="machine-paper torn" aria-hidden>
            <b>{waiting.number}</b>
          </div>
          <Image src={machineWall} alt="" unoptimized draggable={false} loading="eager" className="max-[35rem]:hidden" />
          <Image src={machineWood} alt="" unoptimized draggable={false} loading="eager" className="min-[35.01rem]:hidden" />
          <button
            type="button"
            className="machine-pull"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={onClick}
          >
            <span className="sr-only">{t("Pull a ticket for another question")}</span>
          </button>
        </div>
      </div>

      <section aria-label={t("Questions from the officer")} className="wood">
        <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-5 px-4 pt-6 pb-9 md:px-8 lg:min-h-52 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:px-12 lg:pt-8 lg:pb-10">
          <div key={`${current.question.number}-${asked}-${done}`} className="officer-says beside-machine">
            <p className="text-small text-muted">
              {done
                ? t("Officer")
                : t("Officer, question {n} of {total}", { n: current.question.number, total: CIVICS_2025.bank })}
            </p>
            {asked ? (
              <>
                <p lang="en" aria-live="polite" className="mt-2 text-question text-balance xl:text-[2.75rem] xl:leading-[1.12]">
                  {current.question.stem}
                </p>
                {current.question.meaning && <p className="mt-2 text-reading text-muted">{current.question.meaning}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-x-6">
                  <HearButton text={current.question.stem} />
                </div>
              </>
            ) : (
              <>
                <p aria-live="polite" className="mt-2 text-question text-balance xl:text-[2.75rem] xl:leading-[1.12]">
                  {line}
                </p>
                <p className="mt-2 text-reading text-muted">
                  {done
                    ? t("On the real test, {need} of up to {asked} is a pass.", { need: CIVICS_2025.need, asked: CIVICS_2025.asked })
                    : <Official question={current.question} />}
                </p>
              </>
            )}
          </div>

          <div>
            {asked ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  answer();
                }}
              >
                <label htmlFor="ticket-answer" className="block text-small text-muted">
                  {t("Your answer")}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    ref={input}
                    id="ticket-answer"
                    lang="en"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={500}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    className="h-13 min-w-0 flex-1 rounded-md bg-surface px-4 text-reading text-foreground"
                  />
                  <Button type="submit" size="lg" className="shrink-0">
                    {t("Say it")}
                  </Button>
                </div>
              </form>
            ) : done ? (
              <div className="flex flex-wrap gap-3 lg:pt-7">
                <LinkButton href={freeDaysOn() ? "/sign-up" : "/pricing"} size="lg">
                  {freeDaysOn()
                    ? t("Open all {bank} questions for free", { bank: CIVICS_2025.bank })
                    : t("See what you get")}
                </LinkButton>
                <Button ref={action} type="button" variant="secondary" size="lg" onClick={() => void pull()}>
                  {t("Take a new ticket")}
                </Button>
              </div>
            ) : (
              <>
                <p className="text-small text-muted">{t("Your answer")}</p>
                <div className="mt-2 flex min-h-13 items-center justify-between gap-4">
                  <p dir="auto" className="min-w-0 text-reading font-medium wrap-anywhere">
                    {current.said || t("I don't know")}
                  </p>
                  <Button
                    ref={action}
                    type="button"
                    size="lg"
                    className="shrink-0"
                    onClick={() => {
                      if (!full) return void pull();
                      setRound((r) => ({ ...r, done: true }));
                      setMoves((n) => n + 1);
                    }}
                  >
                    {full ? t("How did I do?") : t("Next ticket")}
                  </Button>
                </div>
              </>
            )}
            <ol ref={stubs} aria-label={t("Your five tickets")} className="mt-4 flex gap-2">
              {Array.from({ length: ROUND }, (_, i) => {
                const pulled = hand[i];
                return pulled ? (
                  <TicketStub key={i} number={pulled.question.number} right={pulled.said === null ? undefined : isRight(pulled)} />
                ) : (
                  <li key={i} aria-hidden className="h-10 w-13 rounded-[2px] border border-dashed border-border-control/60" />
                );
              })}
            </ol>
            {/* Always there, so that nothing moves when the first answer is in. */}
            <p className={cn("mt-3 text-small text-muted", moves > 0 && "invisible")}>
              {freeDaysOn()
                ? t("No account needed. Everything is free through {date}.", { date: lastFreeDay(t.locale) })
                : t("No account needed.")}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

function Official({ question }: { question: TicketQuestion }) {
  const t = useT();
  const { accepted, need } = question;
  const shown = accepted.slice(0, Math.max(3, need));
  return (
    <>
      {accepted.length > 1 ? t("Official answers") : t("Official answer")}:{" "}
      <span lang="en" className="text-foreground">
        {shown.join("; ")}
      </span>
      {accepted.length > shown.length && ` ${t("and {count} more", { count: accepted.length - shown.length })}`}
    </>
  );
}

async function fly(sheet: HTMLElement, from: DOMRect, to: DOMRect) {
  const copy = sheet.cloneNode(true) as HTMLElement;
  copy.classList.add("machine-fly");
  Object.assign(copy.style, {
    left: `${from.left}px`,
    top: `${from.top}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    transform: "none",
  });
  document.body.append(copy);
  sheet.style.opacity = "0";
  const x = to.left - from.left;
  const y = to.top - from.top;
  await copy
    .animate(
      [
        { transform: "none", easing: "cubic-bezier(0.4, 0, 0.7, 0.4)" },
        {
          transform: `translate(${x * 0.08}px, ${from.height * 0.34}px) rotate(7deg)`,
          offset: 0.3,
          easing: "cubic-bezier(0.3, 0, 0.2, 1)",
        },
        { transform: `translate(${x}px, ${y}px) scale(${to.width / from.width}, ${to.height / from.height})` },
      ],
      { duration: 680, fill: "forwards" },
    )
    .finished.catch(() => undefined);
  copy.remove();
}
