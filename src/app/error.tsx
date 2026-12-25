"use client";

import { LoadError } from "@/components/ui/load-error";
import { useT } from "@/components/i18n/lang-provider";

export default function PageError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useT();
  return (
    <main className="page py-12">
      <LoadError title={t("We couldn't load this page")} retry={retry} />
    </main>
  );
}
