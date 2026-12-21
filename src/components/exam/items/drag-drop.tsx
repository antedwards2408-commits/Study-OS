"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, GripVertical, Undo2, X } from "lucide-react";
import type { Choice, DeliverableQuestion, DragDropResponse, DragDropTarget } from "@/types/exam";
import { cn } from "@/lib/utils";
import type { ItemProps } from "./types";
import { RevealPanel, scoreRevealed } from "./item-shell";

type DragDropDeliverable = Extract<DeliverableQuestion, { type: "drag_drop" }>;
export type DragDropItemProps = ItemProps<DragDropDeliverable, DragDropResponse>;

/** Where a token currently lives: a target id, or the option bank. */
type Origin = string; // targetId | BANK
const BANK = "__bank__";

type Held = { tokenId: string; from: Origin };

type DragState = Held & {
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  active: boolean;
};

const DRAG_THRESHOLD_PX = 6;

export function DragDropItem({ question, value, onChange, disabled, reveal }: DragDropItemProps) {
  const { mode, tokens, targets, template } = question.options;
  const locked = disabled || !!reveal;
  const rootId = useId();

  const tokenById = new Map(tokens.map((t) => [t.id, t]));
  const targetById = new Map(targets.map((t) => [t.id, t]));

  // Normalised placements: every target keyed, unknown token ids dropped.
  const placements: Record<string, string | null> = {};
  for (const t of targets) {
    const tok = value?.placements[t.id] ?? null;
    placements[t.id] = tok && tokenById.has(tok) ? tok : null;
  }
  const placedIds = new Set(Object.values(placements).filter((x): x is string => !!x));
  const bankTokens = tokens.filter((t) => !placedIds.has(t.id));

  const [held, setHeld] = useState<Held | null>(null);
  const [hover, setHover] = useState<Origin | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const dragRef = useRef<DragState | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const suppressClick = useRef(false);

  const targetName = (id: Origin) => {
    if (id === BANK) return "the options list";
    const t = targetById.get(id);
    if (!t) return "a blank";
    return mode === "order" ? `position ${t.label}` : `blank ${targets.indexOf(t) + 1}`;
  };
  const tokenName = (id: string) => tokenById.get(id)?.text ?? "item";

  const move = (tokenId: string, from: Origin, to: Origin) => {
    if (from === to) return;
    const next = { ...placements };
    if (to === BANK) {
      if (from !== BANK) next[from] = null;
    } else {
      const occupant = next[to];
      next[to] = tokenId;
      if (from !== BANK) next[from] = occupant ?? null; // swap into the vacated spot
    }
    onChange({ type: "drag_drop", placements: next });
    setAnnouncement(
      to === BANK
        ? `${tokenName(tokenId)} returned to the options list.`
        : `${tokenName(tokenId)} placed in ${targetName(to)}.`,
    );
  };

  // ---- tap / keyboard -----------------------------------------------------
  const onTokenActivate = (tokenId: string, from: Origin, viaKeyboard: boolean) => {
    if (locked) return;
    // Swallow the click that follows a pointer drag (keyboard clicks have detail 0).
    if (suppressClick.current && !viaKeyboard) {
      suppressClick.current = false;
      return;
    }
    suppressClick.current = false;
    if (held?.tokenId === tokenId) {
      setHeld(null);
      setAnnouncement(`${tokenName(tokenId)} put down.`);
      return;
    }
    if (held && from !== BANK) {
      // Tapping a placed token while holding another = drop onto that target.
      move(held.tokenId, held.from, from);
      setHeld(null);
      return;
    }
    if (held && from === BANK && held.from !== BANK) {
      // Holding a placed token and tapping a bank token: swap them.
      move(tokenId, BANK, held.from);
      setHeld(null);
      return;
    }
    setHeld({ tokenId, from });
    setAnnouncement(
      `${tokenName(tokenId)} selected. Choose ${mode === "order" ? "a position" : "a blank"} to place it${
        from !== BANK ? ", or return it to the options list" : ""
      }. Press Escape to cancel.`,
    );
  };

  const onZoneActivate = (to: Origin) => {
    if (locked) return;
    if (!held) {
      setAnnouncement(`Select an option first, then choose ${targetName(to)}.`);
      return;
    }
    move(held.tokenId, held.from, to);
    setHeld(null);
  };

  const onRootKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape" && held) {
      e.stopPropagation();
      setHeld(null);
      setAnnouncement("Cancelled.");
    }
  };

  /** order mode: Alt+ArrowUp/Down moves a placed token one position. */
  const onPlacedKeyDown = (e: ReactKeyboardEvent, targetId: string) => {
    if (locked || mode !== "order" || !e.altKey) return;
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const i = targets.findIndex((t) => t.id === targetId);
    const j = e.key === "ArrowUp" ? i - 1 : i + 1;
    const tokenId = placements[targetId];
    if (j < 0 || j >= targets.length || !tokenId) return;
    const dest = targets[j].id;
    move(tokenId, targetId, dest);
    setHeld(null);
    // keep focus on the moved token after re-render
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(`[data-dd-root="${rootId}"] [data-token-in="${cssEscape(dest)}"]`)
        ?.focus();
    });
  };

  // ---- pointer drag -------------------------------------------------------
  const zoneAt = (x: number, y: number): Origin | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-dd-zone]");
    if (!el || el.closest("[data-dd-root]")?.getAttribute("data-dd-root") !== rootId) return null;
    return el.getAttribute("data-dd-zone");
  };

  const positionGhost = (x: number, y: number, d: DragState) => {
    if (ghostRef.current) {
      ghostRef.current.style.transform = `translate3d(${x - d.offsetX}px, ${y - d.offsetY}px, 0) rotate(-1.5deg) scale(1.03)`;
    }
  };

  const endDrag = () => {
    dragRef.current = null;
    setDrag(null);
    setHover(null);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLElement>, tokenId: string, from: Origin) => {
    suppressClick.current = false;
    if (locked || e.button !== 0) return;
    // On touch, only the grip starts a drag so the rest of the chip scrolls the page.
    // Tap-to-place still works on the whole chip via onClick.
    if (e.pointerType === "touch" && !(e.target as Element).closest("[data-dd-grip]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      tokenId,
      from,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      active: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* element may not support capture (old browsers) — drag still works without */
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
      d.active = true;
      setHeld(null);
      setDrag({ ...d });
      setAnnouncement(`Dragging ${tokenName(d.tokenId)}.`);
    }
    positionGhost(e.clientX, e.clientY, d);
    const z = zoneAt(e.clientX, e.clientY);
    setHover((prev) => (prev === z ? prev : z));
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (d.active) {
      suppressClick.current = true;
      const z = zoneAt(e.clientX, e.clientY);
      if (z) move(d.tokenId, d.from, z);
      else setAnnouncement("Drop cancelled.");
    }
    endDrag();
  };

  const onPointerCancel = () => endDrag();

  const dragging = !!drag?.active;
  useEffect(() => {
    if (!dragging) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      dragRef.current = null;
      suppressClick.current = true; // ignore the click from the eventual pointerup
      setDrag(null);
      setHover(null);
      setAnnouncement("Drag cancelled.");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dragging]);

  // ---- reveal -------------------------------------------------------------
  const isRight = (targetId: string) =>
    reveal ? placements[targetId] === reveal.answer.placements[targetId] : undefined;
  const score = reveal ? scoreRevealed(question, reveal, { type: "drag_drop", placements }) : null;

  // ---- render helpers -----------------------------------------------------
  const tokenChip = (tok: Choice, from: Origin, extra?: { mark?: boolean | undefined }) => {
    const isHeld = held?.tokenId === tok.id;
    const isDragging = drag?.active && drag.tokenId === tok.id;
    return (
      <button
        key={tok.id}
        type="button"
        disabled={locked}
        data-token-in={from === BANK ? undefined : from}
        aria-pressed={isHeld}
        aria-label={`${tok.text}${from === BANK ? "" : `, in ${targetName(from)}`}${
          extra?.mark === true ? " (correct)" : extra?.mark === false ? " (incorrect)" : ""
        }`}
        aria-keyshortcuts={mode === "order" && from !== BANK && !locked ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
        onClick={(e) => onTokenActivate(tok.id, from, e.detail === 0)}
        onKeyDown={from !== BANK ? (e) => onPlacedKeyDown(e, from) : undefined}
        onPointerDown={(e) => onPointerDown(e, tok.id, from)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={endDrag}
        className={cn(
          "group flex w-full select-none items-center gap-2 rounded-xl border bg-surface px-3 py-2 text-left text-sm text-foreground shadow-sm",
          "transition-[transform,opacity] duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1",
          !locked && "cursor-grab active:cursor-grabbing enabled:active:scale-[0.98]",
          locked && "cursor-default shadow-none",
          isHeld ? "border-brand ring-2 ring-brand/30 -translate-y-0.5" : "border-border",
          isDragging && "opacity-30",
          extra?.mark === true && "border-success bg-green-50",
          extra?.mark === false && "border-danger bg-red-50",
        )}
      >
        {!locked && (
          <span
            data-dd-grip
            aria-hidden
            className="-my-2 -ml-2 flex shrink-0 touch-none items-center self-stretch px-2 text-slate-400"
          >
            <GripVertical className="size-4" />
          </span>
        )}
        <span className="flex-1">{tok.text}</span>
        {extra?.mark === true && <Check aria-hidden className="size-4 shrink-0 text-success" />}
        {extra?.mark === false && <X aria-hidden className="size-4 shrink-0 text-danger" />}
      </button>
    );
  };

  const zone = (target: DragDropTarget, inline: boolean) => {
    const tokId = placements[target.id];
    const tok = tokId ? tokenById.get(tokId) : undefined;
    const mark = isRight(target.id);
    const correctTok = reveal ? tokenById.get(reveal.answer.placements[target.id]) : undefined;
    const isHover = hover === target.id;
    const canDrop = !!held && !locked;
    return (
      <span
        key={target.id}
        data-dd-zone={target.id}
        className={cn(
          inline ? "mx-1 inline-flex min-w-[9rem] max-w-full flex-col align-middle" : "flex flex-1 flex-col",
        )}
      >
        <span
          className={cn(
            "block rounded-xl transition-transform duration-150",
            isHover && "scale-[1.02]",
          )}
        >
          {tok ? (
            tokenChip(tok, target.id, { mark })
          ) : (
            <button
              type="button"
              disabled={locked}
              onClick={() => onZoneActivate(target.id)}
              aria-label={`${mode === "order" ? `Position ${target.label}` : `Blank ${targets.indexOf(target) + 1}${target.label ? ` (${target.label})` : ""}`}: empty${
                mark === false ? " (incorrect)" : ""
              }`}
              className={cn(
                "flex w-full items-center justify-center rounded-xl border-2 border-dashed px-3 text-sm text-muted",
                inline ? "min-h-9 py-1" : "min-h-11 py-2",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1",
                isHover || canDrop ? "border-brand bg-brand-soft text-brand" : "border-slate-300 bg-surface",
                mark === false && "border-danger bg-red-50 text-danger",
                locked && "cursor-default",
              )}
            >
              {canDrop ? "Place here" : mode === "cloze" && target.label ? target.label : "Drop here"}
            </button>
          )}
        </span>
        {mark === false && correctTok && (
          <span className="mt-1 text-xs font-medium text-success">Correct: {correctTok.text}</span>
        )}
      </span>
    );
  };

  const bank = (
    <div
      data-dd-zone={BANK}
      className={cn(
        "rounded-2xl border bg-slate-50/60 p-3 transition-[transform] duration-150",
        hover === BANK ? "border-brand scale-[1.01]" : "border-border",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">Options</h4>
        {held && held.from !== BANK && !locked ? (
          <button
            type="button"
            onClick={() => onZoneActivate(BANK)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-brand hover:bg-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Undo2 aria-hidden className="size-3.5" /> Return here
          </button>
        ) : (
          <span className="text-xs text-muted">
            {locked ? `${bankTokens.length} unused` : "Drag, or tap then tap a spot"}
          </span>
        )}
      </div>
      {bankTokens.length > 0 ? (
        <ul role="list" className={cn("gap-2", mode === "cloze" ? "flex flex-wrap" : "grid")}>
          {bankTokens.map((t) => (
            <li key={t.id} className={mode === "cloze" ? "min-w-0" : undefined}>
              {tokenChip(t, BANK)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-2 text-center text-xs text-muted">All options placed.</p>
      )}
    </div>
  );

  let body: ReactNode;
  if (mode === "order") {
    body = (
      <div className="grid gap-4 md:grid-cols-2">
        {bank}
        <div className="rounded-2xl border border-border bg-surface p-3">
          <h4 className="mb-2 text-sm font-semibold text-foreground">Your order</h4>
          <ol className="space-y-2">
            {targets.map((t) => (
              <li key={t.id} className="flex items-start gap-2">
                <span
                  aria-hidden
                  className="mt-2 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand"
                >
                  {t.label}
                </span>
                {zone(t, false)}
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-surface p-4 text-base leading-[2.6] text-foreground">
          {renderTemplate(template ?? "", targetById, (t) => zone(t, true))}
        </div>
        {bank}
      </div>
    );
  }

  const dragTok = drag?.active ? tokenById.get(drag.tokenId) : undefined;

  return (
    <div className="space-y-5" data-dd-root={rootId} onKeyDown={onRootKeyDown}>
      <p className="text-base leading-relaxed text-foreground whitespace-pre-wrap">{question.stem}</p>
      {!locked && (
        <p className="text-xs text-muted">
          {mode === "order"
            ? "Drag each option into position, or tap an option and then tap a position. With a keyboard, press Enter on an option, then on a position; Alt + Arrow keys reorder placed items."
            : "Drag an option into each blank, or tap an option and then tap a blank. With a keyboard, press Enter on an option, then on a blank."}
        </p>
      )}

      {body}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {reveal && score && <RevealPanel score={score} rationale={reveal.rationale} />}

      {dragTok &&
        drag &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={(el) => {
              ghostRef.current = el;
              // Only seed the position once; pointermove owns it afterwards.
              if (el && !el.style.transform) {
                el.style.transform = `translate3d(${drag.startX - drag.offsetX}px, ${drag.startY - drag.offsetY}px, 0)`;
              }
            }}
            aria-hidden
            style={{ width: drag.width }}
            className="pointer-events-none fixed left-0 top-0 z-50 flex items-center gap-2 rounded-xl border border-brand bg-surface px-3 py-2 text-sm text-foreground opacity-95 shadow-lg will-change-transform"
          >
            <GripVertical className="size-4 shrink-0 text-brand" />
            <span className="flex-1">{dragTok.text}</span>
          </div>,
          document.body,
        )}
    </div>
  );
}

// ---------------------------------------------------------------------------

function renderTemplate(
  template: string,
  targets: Map<string, DragDropTarget>,
  renderZone: (t: DragDropTarget) => ReactNode,
): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[\[([^\]]+)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template))) {
    if (m.index > last) out.push(<span key={`t${last}`}>{template.slice(last, m.index)}</span>);
    const t = targets.get(m[1].trim());
    out.push(t ? renderZone(t) : <span key={`u${m.index}`}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  if (last < template.length) out.push(<span key={`t${last}`}>{template.slice(last)}</span>);
  return out;
}

function cssEscape(s: string) {
  return typeof CSS !== "undefined" && CSS.escape ? CSS.escape(s) : s.replace(/"/g, '\\"');
}
