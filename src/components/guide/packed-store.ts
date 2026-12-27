"use client";

import { useSyncExternalStore } from "react";

// What a learner has ticked off on the packing list, in this browser only. One of the ticks says
// that they were arrested, so it belongs to the account and goes with it. Visitors without an account
// (null) may share the computer: their ticks are never saved.

const PREFIX = "guide:packed:";
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
/** For visitors, and browsers that don't let us save: the ticks then last until the page closes. */
const unsaved = new Map<string | null, string>();

const read = (userId: string | null): string => {
  if (userId === null) return unsaved.get(null) ?? "";
  try {
    return localStorage.getItem(PREFIX + userId) ?? unsaved.get(userId) ?? "";
  } catch {
    return unsaved.get(userId) ?? "";
  }
};

/** The ids that are ticked, and a function that ticks one or takes the tick away. */
export function usePacked(userId: string | null): [Set<string>, (id: string) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(userId), () => "");
  const packed = new Set(raw.split(",").filter(Boolean));
  return [
    packed,
    (id) => {
      const next = new Set(packed);
      if (!next.delete(id)) next.add(id);
      const value = [...next].join(",");
      unsaved.set(userId, value);
      try {
        if (userId !== null) localStorage.setItem(PREFIX + userId, value);
      } catch {
        // See `unsaved`.
      }
      listeners.forEach((l) => l());
    },
  ];
}

export function forgetPacked(userId: string) {
  unsaved.delete(userId);
  try {
    localStorage.removeItem(PREFIX + userId);
  } catch {
    // Nothing was saved then.
  }
}
