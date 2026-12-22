"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { generateFlashcardsAction, type GenerateFlashcardsState } from "@/lib/actions/flashcards";

const initialState: GenerateFlashcardsState = { error: null };

export function GenerateFlashcardsForm({
  materialId,
  courseId,
  title,
  label,
}: {
  materialId: string;
  courseId: string;
  /** Material title, for screen readers. */
  title: string;
  label: string;
}) {
  const [state, formAction, pending] = useActionState(generateFlashcardsAction, initialState);

  return (
    <form action={formAction} className="flex flex-col items-start gap-2 sm:items-end">
      <input type="hidden" name="materialId" value={materialId} />
      <input type="hidden" name="courseId" value={courseId} />
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        aria-disabled={pending}
        aria-busy={pending}
        onClick={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        {pending ? "Making cards…" : label}
        <span className="sr-only"> from {title}</span>
      </Button>
      {state.error && (
        <p role="alert" className="max-w-64 text-small text-danger sm:text-right">
          {state.error}
        </p>
      )}
    </form>
  );
}
