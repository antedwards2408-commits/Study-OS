// Answers to the free diagnostic, kept for this tab so the score is still there after a look at
// the offer or a reload. Nothing is sent anywhere.

export type TeaserState = {
  /** Question on screen; the number of questions means the score. */
  index: number;
  answers: Record<string, string[]>;
  /** Questions the visitor counted as correct themselves. */
  counted: string[];
};

const KEY = "studyos-teaser";
const EMPTY: TeaserState = { index: 0, answers: {}, counted: [] };

let state: TeaserState | null = null;
const listeners = new Set<() => void>();

function restore(): TeaserState {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as TeaserState | null;
    if (saved && typeof saved.index === "number" && saved.answers && Array.isArray(saved.counted)) return saved;
  } catch {
    // Storage is blocked or damaged: start fresh.
  }
  return EMPTY;
}

export const readTeaser = {
  live: (): TeaserState => (state ??= restore()),
  server: (): TeaserState => EMPTY,
};

export function subscribeTeaser(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function updateTeaser(change: (state: TeaserState) => TeaserState): void {
  state = change(readTeaser.live());
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Still works until the page is closed.
  }
  listeners.forEach((l) => l());
}

export const resetTeaser = (): void => updateTeaser(() => EMPTY);
