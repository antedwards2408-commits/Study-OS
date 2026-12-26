import { OWN_FORM } from "./script";

// The learner's own Form N-400, as far as the officer asks about it here. It stays in their
// browser: see src/components/interview/my-form-store.ts. Pure.

/** Question id → what their form says. */
export type MyForm = Readonly<Record<string, string>>;

export type FormField = {
  /** Id of the question the officer asks. */
  id: string;
  label: string;
  hint?: string;
  /** Pick one of these. Without them it is a text. */
  choices?: readonly string[];
};

const YES_NO = ["No", "Yes"] as const;

export const ABOUT_FIELDS: readonly FormField[] = [
  { id: "name", label: "Your name" },
  { id: "other-names", label: "Other names you have used", hint: "Write No if there are none." },
  { id: "change-name", label: "You want to legally change your name", choices: YES_NO },
  { id: "birth-date", label: "Date of birth", hint: "With the month as a word: March 5, 1980" },
  { id: "birth-place", label: "City and country of birth" },
  { id: "parents", label: "One of your parents is a US citizen", choices: YES_NO },
  {
    id: "marital",
    label: "Marital status",
    choices: ["Single, never married", "Married", "Divorced", "Widowed", "Separated", "Marriage annulled"],
  },
  { id: "times-married", label: "How many times you have been married" },
  { id: "living", label: "Home address" },
  { id: "working", label: "Job and employer" },
  { id: "last-trip", label: "Last trip outside the United States", hint: "Where you went, and the dates you left and came back" },
];

/** Part 11 of the form. The label is the official question. */
export const EVER_FIELDS: readonly { id: string; question: string }[] = OWN_FORM.ever.map((q) => ({
  id: q.id,
  question: q.text,
}));

export const MAX_ANSWER = 200;
const IDS = new Set([...OWN_FORM.about, ...OWN_FORM.ever].map((q) => q.id));

/** What was saved, without anything that doesn't belong to a question. */
export function readForm(raw: string | null): MyForm {
  try {
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (!data || typeof data !== "object") return {};
    return Object.fromEntries(
      Object.entries(data).flatMap(([id, value]) =>
        IDS.has(id) && typeof value === "string" && value.trim() ? [[id, value.trim().slice(0, MAX_ANSWER)]] : [],
      ),
    );
  } catch {
    return {};
  }
}
