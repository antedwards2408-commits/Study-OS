"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";

/** Opens the tutor in a new tab with this question already written down, so the practice stays open. */
export function AskTutor({ question }: { question: string }) {
  const t = useT();
  return (
    <Link
      href={`/tutor?about=${encodeURIComponent(question)}`}
      target="_blank"
      prefetch={false}
      className="press inline-flex min-h-11 items-center gap-2 text-small text-brand-text underline-offset-4 hover:underline"
    >
      <MessageCircle className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      {t("Ask the tutor about this question")}
      <span className="sr-only"> {t("(opens in a new tab)")}</span>
    </Link>
  );
}
