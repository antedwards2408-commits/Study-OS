"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { Trash2 } from "lucide-react";
import { deleteCourse } from "@/lib/actions/courses";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending}>
      {pending ? "Deleting…" : "Delete course"}
    </Button>
  );
}

export function DeleteCourseButton({ courseId, courseName }: { courseId: string; courseName: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${courseName}`}
        onClick={() => sheet.current?.showModal()}
        className="press -mr-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-fill hover:text-danger"
      >
        <Trash2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </button>
      <Sheet
        ref={sheet}
        title={`Delete ${courseName}?`}
        description="Its materials, flashcards, quizzes and progress leave your account. You can't undo it."
      >
        <form action={deleteCourse} className="flex flex-col gap-3 sm:flex-row">
          <input type="hidden" name="courseId" value={courseId} />
          <Button type="button" variant="secondary" onClick={() => sheet.current?.close()}>
            Keep course
          </Button>
          <ConfirmButton />
        </form>
      </Sheet>
    </>
  );
}
