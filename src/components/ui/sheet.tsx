"use client";

import { useId, type ReactNode, type Ref } from "react";

/** Native <dialog>: bottom sheet on phones, centred above. Open it with `ref.showModal()`. */
export function Sheet({
  ref,
  title,
  description,
  isLocked = () => false,
  children,
}: {
  ref: Ref<HTMLDialogElement>;
  title: string;
  description?: ReactNode;
  /** Ignore Esc and outside clicks, e.g. while saving. */
  isLocked?: () => boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className="sheet overflow-y-auto"
      onCancel={(event) => {
        if (isLocked() && event.target === event.currentTarget) event.preventDefault();
      }}
      onClose={(event) => {
        // Browsers let a second Esc past a cancelled "cancel" event.
        if (isLocked() && event.target === event.currentTarget) event.currentTarget.showModal();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click outside its content.
        if (!isLocked() && event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div>
        <h2 id={id} className="text-title-2 text-foreground">
          {title}
        </h2>
        {description && <p className="mt-2 text-body text-muted">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </dialog>
  );
}
