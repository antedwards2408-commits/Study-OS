import type { CSSProperties } from "react";

/** Quiet stand-in while a page loads. A fast load finishes before it fades in, so nothing flashes. */
export function PageSkeleton() {
  return (
    <div
      role="status"
      className="enter-fade flex max-w-[720px] flex-col gap-8"
      style={{ "--at": "120ms" } as CSSProperties}
    >
      <span className="sr-only">Loading</span>
      <div className="h-9 w-48 rounded-xl bg-fill" />
      <div className="h-44 rounded-2xl bg-fill" />
      <div className="flex flex-col gap-4">
        <div className="h-14 rounded-xl bg-fill" />
        <div className="h-14 rounded-xl bg-fill" />
        <div className="h-14 rounded-xl bg-fill" />
      </div>
    </div>
  );
}
