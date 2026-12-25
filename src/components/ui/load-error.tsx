"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useT } from "@/components/i18n/lang-provider";

/** Body of an error boundary. Next.js hides server error text in production, so it isn't shown. */
export function LoadError({ title, retry }: { title: string; retry: () => void }) {
  const t = useT();
  return (
    <div role="alert">
      <EmptyState
        title={title}
        description={t("Check your connection and try again.")}
        action={<Button variant="secondary" onClick={() => retry()}>
            {t("Try again")}
          </Button>}
      />
    </div>
  );
}
