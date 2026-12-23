/** Quiet stand-in shown the moment a link is tapped, until the page is ready. */
export function PageSkeleton() {
  return (
    <div role="status" className="flex max-w-[720px] flex-col gap-8">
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
