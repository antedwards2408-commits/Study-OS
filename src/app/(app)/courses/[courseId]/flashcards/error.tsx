"use client";

import { LoadError } from "@/components/ui/load-error";

export default function FlashcardsError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <LoadError title="We couldn't load your flashcards" retry={retry} />;
}
