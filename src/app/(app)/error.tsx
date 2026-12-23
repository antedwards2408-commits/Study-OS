"use client";

import { LoadError } from "@/components/ui/load-error";

export default function AppError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <LoadError title="We couldn't load this page" retry={retry} />;
}
