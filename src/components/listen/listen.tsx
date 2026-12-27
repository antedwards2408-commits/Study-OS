"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Loader2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { OwnText, Meaning, useHelp } from "@/components/exam/help-language";
import { useHasVoice } from "@/components/exam/speech";
import { useT } from "@/components/i18n/lang-provider";
import { Card } from "@/components/ui/card";
import { questionNumber } from "@/lib/exam/civics";
import { findHelp } from "@/lib/exam/help";
import type { ListenItem } from "@/lib/exam/listen";
import { LANGUAGES } from "@/lib/i18n/languages";
import { cn } from "@/lib/utils";
import { ListenPlayer, type Phase } from "./player";

type ListId = "all" | "missed" | "senior";
const PAUSES = [3, 5, 8] as const;
const PHASES: Record<Phase, string> = {
  question: "Listen to the question",
  pause: "Your turn: say the answer",
  answer: "The official answer",
  meaning: "What it means",
};

const roundButton =
  "press inline-flex h-14 w-14 items-center justify-center rounded-full bg-fill text-foreground hover:bg-fill-strong";

type Remembered = { list?: ListId; pause?: number; slow?: boolean; explain?: boolean; at?: Partial<Record<ListId, string>> };
function remembered(key: string): Remembered {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}
function remember(key: string, change: Remembered) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...remembered(key), ...change }));
  } catch {
    // Private mode: it starts at the first question next time.
  }
}

const noSubscription = () => () => {};

/** The player needs the browser's memory of where the learner stopped, so it starts there. */
export function Listen({ items, storageKey }: { items: ListenItem[]; storageKey: string }) {
  const ready = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  return ready ? <Player items={items} storageKey={storageKey} /> : <div className="min-h-[560px]" />;
}

function Player({ items, storageKey }: { items: ListenItem[]; storageKey: string }) {
  const t = useT();
  const [start] = useState(() => remembered(storageKey));
  const lists: Record<ListId, ListenItem[]> = {
    all: items,
    missed: items.filter((i) => i.missed),
    senior: items.filter((i) => i.senior),
  };
  const [list, setList] = useState<ListId>(start.list && lists[start.list]?.length > 0 ? start.list : "all");
  const [pause, setPause] = useState<number>(PAUSES.find((p) => p === start.pause) ?? 5);
  const [slow, setSlow] = useState(start.slow ?? false);
  const [explain, setExplain] = useState(start.explain ?? true);
  const { help } = useHelp();
  const hasVoice = useHasVoice(t.lang);
  const canExplain = help !== null && hasVoice;
  const [player] = useState(() => {
    const p = new ListenPlayer();
    p.setOptions({ pause, slow });
    p.open(lists[list], position(list));
    return p;
  });
  const { index, status, phase, device, silent } = useSyncExternalStore(player.subscribe, player.snapshot, player.snapshot);
  const current = lists[list][index];
  const on = status === "playing" || status === "loading";

  function position(id: ListId): number {
    const at = remembered(storageKey).at?.[id];
    return Math.max(0, lists[id].findIndex((i) => i.id === at));
  }

  useEffect(() => () => player.stop(), [player]);

  // The translations and the voices of the device come a moment later than the page.
  useEffect(() => {
    player.setOptions({
      pause,
      slow,
      meaning:
        explain && canExplain
          ? {
              lang: t.lang,
              of: (item) => {
                // "Seis (6) años" says the number once. The names of people in office have no translation.
                const own = [item.question.text, ...item.answers].map((text) => findHelp(help, text)?.text.replace(/\s*[(（][\d,.]+[)）]/g, ""));
                return own[0] ? own.filter(Boolean).join(". ").replace(/([?？؟।.])\. /g, "$1 ") : null;
              },
            }
          : null,
    });
  }, [player, pause, slow, explain, canExplain, help, t.lang]);

  useEffect(() => {
    if (current) remember(storageKey, { at: { ...remembered(storageKey).at, [list]: current.id } });
  }, [current, list, storageKey]);

  // Buttons on the lock screen, the headphones and the car.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const { mediaSession } = navigator;
    const actions: [MediaSessionAction, () => void][] = [
      ["play", () => player.play()],
      ["pause", () => player.pause()],
      ["previoustrack", () => player.skip(-1)],
      ["nexttrack", () => player.skip(1)],
    ];
    for (const [action, run] of actions) mediaSession.setActionHandler(action, run);
    return () => {
      for (const [action] of actions) mediaSession.setActionHandler(action, null);
      mediaSession.metadata = null;
    };
  }, [player]);
  const stem = current?.question.text;
  useEffect(() => {
    if (!("mediaSession" in navigator) || !stem) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: stem, artist: "PassN400" });
  }, [stem]);

  if (!current) return null;
  const ownAnswers = current.answers.flatMap((a) => {
    const own = findHelp(help, a)?.text;
    return own && own !== a ? [own] : [];
  });

  function choose(id: ListId) {
    setList(id);
    remember(storageKey, { list: id });
    player.open(lists[id], position(id));
  }
  function change(next: { pause?: number; slow?: boolean; explain?: boolean }) {
    const options = { pause, slow, explain, ...next };
    setPause(options.pause);
    setSlow(options.slow);
    setExplain(options.explain);
    remember(storageKey, options);
  }

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
      <Card className="flex flex-col gap-8 sm:p-8">
        <div className="flex min-h-64 flex-col gap-4 sm:min-h-56">
          <p className="text-small text-muted">
            {t.rich("{n} of {total}", {
              n: <span className="font-mono tabular-nums">{index + 1}</span>,
              total: <span className="font-mono tabular-nums">{lists[list].length}</span>,
            })}
            {", "}
            {t("official question {number}", { number: questionNumber(current.id) })}
          </p>
          <h2 lang="en" dir="ltr" className="text-title-1 text-balance text-foreground">
            {current.question.text}
          </h2>
          <Meaning text={current.question.text} />
          {on || status === "paused" ? (
            <div>
              <p className="text-body font-medium text-brand-text">{t(PHASES[phase])}</p>
              {(phase === "answer" || phase === "meaning") && (
                <>
                  <p lang="en" dir="ltr" className="mt-1 text-reading text-foreground">{current.answer.text}</p>
                  {ownAnswers.length > 0 && <OwnText text={t.list(ownAnswers)} className="text-body text-foreground" />}
                </>
              )}
            </div>
          ) : (
            <p className="text-body text-muted">{t("Press play. It goes on by itself.")}</p>
          )}
        </div>
        <div className="flex items-center justify-center gap-6">
          <button type="button" onClick={() => player.skip(-1)} className={roundButton} aria-label={t("Previous question")}>
            <SkipBack className="h-6 w-6 rtl:rotate-180" strokeWidth={1.5} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => (on ? player.pause() : player.play())}
            aria-label={on ? t("Pause") : t("Play")}
            className="press inline-flex h-24 w-24 items-center justify-center rounded-full bg-brand text-on-brand hover:bg-brand-hover"
          >
            {status === "loading" ? (
              <Loader2 className="h-9 w-9 animate-spin" strokeWidth={1.5} aria-hidden />
            ) : on ? (
              <Pause className="h-9 w-9 fill-current" strokeWidth={1.5} aria-hidden />
            ) : (
              <Play className="ms-1 h-9 w-9 fill-current" strokeWidth={1.5} aria-hidden />
            )}
          </button>
          <button type="button" onClick={() => player.skip(1)} className={roundButton} aria-label={t("Next question")}>
            <SkipForward className="h-6 w-6 rtl:rotate-180" strokeWidth={1.5} aria-hidden />
          </button>
        </div>
        {(silent || (device && on)) && (
          <p role="status" className="text-small text-muted">
            {silent
              ? t("There is no recording right now, and this device can't read out loud. Try again later.")
              : t("The recording isn't available right now, so your device reads. Keep the screen on, or it stops.")}
          </p>
        )}
      </Card>

      <div className="flex flex-col gap-8">
        <Options legend={t("Questions")}>
          <Option name="list" checked={list === "all"} onPick={() => choose("all")} detail={lists.all.length}>
            {t("All of them")}
          </Option>
          {lists.missed.length > 0 && (
            <Option name="list" checked={list === "missed"} onPick={() => choose("missed")} detail={lists.missed.length}>
              {t("The ones you missed")}
            </Option>
          )}
          <Option name="list" checked={list === "senior"} onPick={() => choose("senior")} detail={lists.senior.length}>
            {t("65/20 list")}
          </Option>
        </Options>
        <Options legend={t("Time to say your answer")}>
          {PAUSES.map((seconds) => (
            <Option key={seconds} name="pause" checked={pause === seconds} onPick={() => change({ pause: seconds })}>
              {t("{seconds} seconds", { seconds })}
            </Option>
          ))}
        </Options>
        <Options legend={t("Voice")}>
          <Option name="voice" checked={!slow} onPick={() => change({ slow: false })}>
            {t("Normal")}
          </Option>
          <Option name="voice" checked={slow} onPick={() => change({ slow: true })}>
            {t("Slow")}
          </Option>
        </Options>
        {canExplain && (
          <div>
            <Options legend={t("Say the meaning after each answer")}>
              <Option name="explain" checked={explain} onPick={() => change({ explain: true })}>
                <bdi lang={LANGUAGES[t.lang].tag}>{LANGUAGES[t.lang].name}</bdi>
              </Option>
              <Option name="explain" checked={!explain} onPick={() => change({ explain: false })}>
                {t("English only")}
              </Option>
            </Options>
            <p className="mt-2 text-small text-muted">
              {t("Your device reads the meaning, so you hear it only while the screen is on.")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Options({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-2 text-small font-medium text-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Option({
  name,
  checked,
  onPick,
  detail,
  children,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  detail?: number;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "press flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 text-body text-foreground",
        "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-text",
        checked ? "border-brand bg-brand-soft" : "border-border-control bg-surface hover:border-muted",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onPick} className="sr-only" />
      {children}
      {detail !== undefined && <span className="font-mono text-small tabular-nums text-muted">{detail}</span>}
    </label>
  );
}
