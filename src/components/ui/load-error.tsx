"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** Body of an error boundary. Next.js hides server error text in production, so it isn't shown. */
export function LoadError({ title, retry }: { title: string; retry: () => void }) {
  return (
    <div role="alert">
      <EmptyState
        title={title}
        description="Check your connection and try again."
        action={
          <Button variant="secondary" onClick={() => retry()}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
