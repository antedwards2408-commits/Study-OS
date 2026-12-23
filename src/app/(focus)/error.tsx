"use client";

import { LoadError } from "@/components/ui/load-error";

export default function PageError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="page py-12">
      <LoadError title="We couldn't load this page" retry={retry} />
    </main>
  );
}
