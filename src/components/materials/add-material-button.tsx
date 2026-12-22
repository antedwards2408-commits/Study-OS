"use client";

import { useRef, useState } from "react";
import { UploadForm } from "@/components/materials/upload-form";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

export function AddMaterialButton({ courseId }: { courseId: string }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  // A ref as well: the dialog's close event can arrive before the next render.
  const locked = useRef(false);
  return (
    <>
      <Button type="button" onClick={() => sheet.current?.showModal()}>
        Add material
      </Button>
      <Sheet ref={sheet} title="Add material" isLocked={() => locked.current}>
        <UploadForm
          courseId={courseId}
          onUploaded={() => sheet.current?.close()}
          onBusyChange={(next) => {
            locked.current = next;
            setBusy(next);
          }}
        />
        <Button type="button" variant="ghost" className="mt-3 -ml-5" disabled={busy} onClick={() => sheet.current?.close()}>
          Close
        </Button>
      </Sheet>
    </>
  );
}
