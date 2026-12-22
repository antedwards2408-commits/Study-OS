"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { createCourse } from "@/lib/actions/courses";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const SUBJECT_SUGGESTIONS = [
  "Fundamentals of nursing",
  "Medical-surgical nursing",
  "Pharmacology",
  "Maternal and newborn",
  "Pediatrics",
  "Mental health",
];

function CreateSubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? "Creating…" : "Create course"}
    </Button>
  );
}

export function CreateCourseButton({ label = "New course" }: { label?: string }) {
  const sheet = useRef<HTMLDialogElement>(null);

  return (
    <>
      <Button type="button" onClick={() => sheet.current?.showModal()}>
        {label}
      </Button>

      <Sheet ref={sheet} title="New course" description="You can add materials right after.">
        <form action={createCourse} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="course-name" className="text-small font-medium text-foreground">
              Course name
            </label>
            <input
              id="course-name"
              name="name"
              required
              autoComplete="off"
              className={cn(inputClass, inputBorder(false))}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="course-subject" className="text-small font-medium text-foreground">
              Subject <span className="font-normal text-muted">(optional)</span>
            </label>
            <input
              id="course-subject"
              name="subject"
              list="course-subject-suggestions"
              autoComplete="off"
              className={cn(inputClass, inputBorder(false))}
            />
            <datalist id="course-subject-suggestions">
              {SUBJECT_SUGGESTIONS.map((subject) => (
                <option key={subject} value={subject} />
              ))}
            </datalist>
          </div>

          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <CreateSubmitButton />
            <Button type="button" variant="secondary" onClick={() => sheet.current?.close()}>
              Cancel
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
