"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readForm, type MyForm } from "@/lib/interview/my-form";

// The learner's own form answers, in this browser only. Never sent to us as a whole: an answer in
// the mock interview takes along what the form says about that one question.

const PREFIX = "my-n400:";
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

const read = (userId: string): string | null => {
  try {
    return localStorage.getItem(PREFIX + userId);
  } catch {
    return null;
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  // Changed in another tab.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

/** What is saved now. Empty on the server and until the page is interactive. */
export function useMyForm(userId: string): MyForm {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(userId),
    () => null,
  );
  return useMemo(() => readForm(raw), [raw]);
}

/** False when this browser doesn't let us save. */
export function saveMyForm(userId: string, form: MyForm): boolean {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(form));
    changed();
    return true;
  } catch {
    return false;
  }
}

export function deleteMyForm(userId: string) {
  try {
    localStorage.removeItem(PREFIX + userId);
  } catch {
    // Nothing was saved then.
  }
  changed();
}
