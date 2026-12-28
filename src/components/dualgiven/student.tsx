"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Check, Minus, X } from "lucide-react";
import { HearButton } from "@/components/exam/speech";
import { Button, LinkButton } from "@/components/ui/button";
import plane from "@/images/briefing-room/plane.webp";
import { CLAIMS, type Result } from "@/lib/dualgiven/claims";
import { cn } from "@/lib/utils";

const MARK: Record<Result, { icon: typeof Check; label: string; paper: string; dot: string }> = {
  taught: { icon: Check, label: "taught", paper: "bg-ticket-right", dot: "bg-ticket-check" },
  told: { icon: Minus, label: "corrected, not taught", paper: "bg-ticket-yellow", dot: "bg-ink" },
  missed: { icon: X, label: "got it wrong", paper: "bg-ticket-wrong", dot: "bg-ticket-cross" },
};

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The paper airplane in the room, and the student under it. Every airplane carries something the
 * student believes: answer it, and catch the next. Nothing is saved.
 */
export function Student({ children }: { children: ReactNode }) {
  /** The reply picked for each claim so far. */
  const [picked, setPicked] = useState<number[]>([]);
  /** The claim on screen; past the last one is the result. */
  const [at, setAt] = useState(0);
  const sheet = useRef<HTMLButtonElement>(null);
  const places = useRef<HTMLOListElement>(null);
  const busy = useRef(false);

  const done = at === CLAIMS.length;
  const claim = CLAIMS[Math.min(at, CLAIMS.length - 1)];
  const reply = done ? undefined : claim.replies[picked[at]];
  const results = picked.map((choice, i) => CLAIMS[i].replies[choice].result);
  const count = (result: Result) => results.filter((r) => r === result).length;

  // After a reply or a new claim, the keyboard is where it goes on.
  const action = useRef<HTMLButtonElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  const [moves, setMoves] = useState(0);
  useEffect(() => {
    if (moves > 0) (action.current ?? said.current)?.focus({ preventScroll: true });
  }, [moves]);

  // Once, the airplane dips: it can be caught.
  useEffect(() => {
    if (calm()) return;
    const timer = setTimeout(() => {
      if (busy.current) return;
      sheet.current?.animate(
        [{ transform: "none" }, { transform: "translate(-6%, 9%) rotate(-5deg)" }, { transform: "none" }],
        { duration: 760, easing: "ease-in-out" },
      );
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  /** The airplane flies to its place, and the student says what it carries. */
  async function catchNext() {
    const paper = sheet.current;
    if (busy.current || !paper) return;
    // Not answered yet: the airplane only shows where to look.
    if (!done && picked[at] === undefined) {
      said.current?.scrollIntoView({ block: "center" });
      said.current?.focus({ preventScroll: true });
      return;
    }
    busy.current = true;
    const next = done ? 0 : at + 1;
    const from = paper.getBoundingClientRect();
    const to = places.current?.children[Math.min(next, CLAIMS.length - 1)]?.getBoundingClientRect();
    const flies = next < CLAIMS.length && to && !calm() && to.top < window.innerHeight && from.bottom > 0;
    if (flies) await fly(paper, from, to);
    flushSync(() => {
      if (done) setPicked([]);
      setAt(next);
      setMoves((n) => n + 1);
    });
    if (flies) {
      paper.style.opacity = "";
      paper.animate([{ transform: "translate(46%, -34%) rotate(8deg)", opacity: 0 }, { transform: "none", opacity: 1 }], {
        duration: 520,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
    }
    busy.current = false;
  }

  return (
    <>
      <div className="sign">
        {children}
        <button ref={sheet} type="button" className="paper-plane" onClick={() => void catchNext()}>
          <Image src={plane} alt="" unoptimized draggable={false} loading="eager" />
          <span className="sr-only">Catch the student&apos;s next paper airplane</span>
        </button>
      </div>

      <section id="student" aria-label="Try it: teach the student" className="wood">
        <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-6 px-4 pt-6 pb-9 md:px-8 lg:min-h-[24rem] lg:grid-cols-2 lg:px-12 lg:pt-9 lg:pb-11">
          <div key={`${at}-${reply ? "answered" : "asked"}`} className="officer-says beside-plane">
            <p className="text-small text-muted">
              {done ? "Your five" : `${reply ? "What happened" : "Your student"}, ${at + 1} of ${CLAIMS.length}: ${claim.topic}`}
            </p>
            <p
              ref={said}
              tabIndex={-1}
              aria-live="polite"
              className="mt-2 text-question text-balance outline-none xl:text-[2.5rem] xl:leading-[1.14]"
            >
              {done
                ? `You taught ${count("taught")} of ${CLAIMS.length}.`
                : reply
                  ? reply.title
                  : `“${claim.says}”`}
            </p>
            {done ? (
              <p className="mt-3 max-w-[56ch] text-reading text-muted">
                {summary(count("told"), count("missed"))} In DualGiven you won&apos;t pick from a list. You&apos;ll talk, and the
                student will answer back.
              </p>
            ) : reply ? (
              <>
                <p className="mt-3 max-w-[56ch] text-reading">{reply.note}</p>
                <p className="mt-3 max-w-[60ch] text-body text-muted">
                  {claim.fact} <span className="block text-small">Source: {claim.source}</span>
                </p>
              </>
            ) : (
              <div className="mt-2">
                <HearButton text={claim.says} label="Hear the student" />
              </div>
            )}
          </div>

          <div>
            {done ? (
              <div className="flex flex-wrap gap-3 lg:pt-7">
                <LinkButton href="#waitlist" size="lg">
                  Join the waitlist
                </LinkButton>
                <Button ref={action} type="button" variant="secondary" size="lg" onClick={() => void catchNext()}>
                  Teach them again
                </Button>
              </div>
            ) : reply ? (
              <>
                <p className="text-small text-muted">You said</p>
                <p className="mt-2 text-reading font-medium">{reply.text}</p>
                <Button ref={action} type="button" size="lg" className="mt-5" onClick={() => void catchNext()}>
                  {at + 1 === CLAIMS.length ? "How did I do?" : "Next from the student"}
                </Button>
              </>
            ) : (
              <>
                <p id="reply-label" className="text-small text-muted">
                  What do you say?
                </p>
                <ul aria-labelledby="reply-label" className="mt-2 grid gap-2">
                  {claim.replies.map((option, i) => (
                    <li key={option.text}>
                      <button
                        type="button"
                        className="press flex min-h-14 w-full items-center rounded-md border border-border-control bg-surface px-4 py-3 text-start text-body font-medium hover:bg-brand-soft"
                        onClick={() => {
                          setPicked((all) => [...all.slice(0, at), i]);
                          setMoves((n) => n + 1);
                        }}
                      >
                        {option.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <ol ref={places} aria-label="Your five replies" className="mt-6 flex gap-2">
              {CLAIMS.map((item, i) => {
                const mark = results[i] && MARK[results[i]];
                return (
                  <li
                    key={item.topic}
                    className={cn(
                      "relative grid h-10 w-13 place-items-center rounded-[2px] font-name text-xl lining-nums",
                      mark
                        ? `text-ink ${mark.paper}`
                        : i === at
                          ? "bg-ticket-paper text-ink"
                          : "border border-dashed border-border-control/60 text-transparent",
                    )}
                  >
                    <span className="sr-only">{`${item.topic}: ${mark ? mark.label : "not answered yet"}`}</span>
                    <span aria-hidden>{i + 1}</span>
                    {mark && (
                      <mark.icon
                        className={cn("absolute -end-1.5 -top-1.5 h-5 w-5 rounded-full p-0.5 text-paper", mark.dot)}
                        strokeWidth={3}
                        aria-hidden
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>
    </>
  );
}

function summary(told: number, missed: number): string {
  if (told + missed === 0) return "Every reply made the student think.";
  const parts = [
    told > 0 && `${told} ${told === 1 ? "reply" : "replies"} had the right fact without the teaching`,
    missed > 0 && `${missed} left the student with the wrong idea`,
  ].filter(Boolean);
  return `${parts.join(", and ")}.`;
}

async function fly(paper: HTMLElement, from: DOMRect, to: DOMRect) {
  const copy = paper.querySelector("img")!.cloneNode() as HTMLElement;
  copy.className = "paper-plane-flying";
  Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(copy);
  paper.style.opacity = "0";
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top + to.height / 2 - (from.top + from.height / 2);
  await copy
    .animate(
      [
        { transform: "none", easing: "cubic-bezier(0.4, 0, 0.7, 0.6)" },
        { transform: `translate(${x * 0.45 - 40}px, ${y * 0.3 - 30}px) rotate(-9deg) scale(0.8)`, offset: 0.45, easing: "cubic-bezier(0.3, 0.4, 0.2, 1)" },
        { transform: `translate(${x}px, ${y}px) rotate(4deg) scale(${to.width / from.width})` },
      ],
      { duration: 760, fill: "forwards" },
    )
    .finished.catch(() => undefined);
  copy.remove();
}
