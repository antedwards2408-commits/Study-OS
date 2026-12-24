"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button, LinkButton } from "@/components/ui/button";
import type { ExamFormat } from "@/lib/exam/exam-sets";

/** Opens a practice exam, or the learner's unfinished copy of it. */
export function StartExamButton({
  format,
  number,
  title,
  children,
  variant = "secondary",
  size = "sm",
}: {
  format: ExamFormat;
  number: number;
  /** Which exam, for screen readers. */
  title: string;
  children: string;
  variant?: "primary" | "secondary";
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; needsPass: boolean } | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/exam/practice-exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, number }),
      });
      const data = (await res.json().catch(() => null)) as { sessionId?: string; error?: string } | null;
      if (res.ok && data?.sessionId) {
        router.push(`/exam/session/${data.sessionId}`);
        return; // stays locked while the exam opens
      }
      setError({ message: data?.error || "Couldn't open the exam. Try again.", needsPass: res.status === 402 });
    } catch {
      setError({ message: "Network error. Check your connection and try again.", needsPass: false });
    }
    setPending(false);
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button type="button" variant={variant} size={size} onClick={start} disabled={pending} aria-busy={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {children}
        <span className="sr-only"> {title}</span>
      </Button>
      {error && (
        <div role="alert" className="flex max-w-56 flex-col items-end gap-2 text-right text-small text-danger">
          {error.message}
          {error.needsPass && (
            <LinkButton href="/pricing" variant="secondary" size="sm">
              Get full access
            </LinkButton>
          )}
        </div>
      )}
    </div>
  );
}
