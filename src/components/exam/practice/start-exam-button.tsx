"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExamFormat } from "@/lib/exam/exam-sets";
import { useT } from "@/components/i18n/lang-provider";

/** Opens a practice test, or the learner's unfinished copy of it. */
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
  /** Which test, for screen readers. */
  title: string;
  children: string;
  variant?: "primary" | "secondary";
  size?: "sm" | "md";
}) {
  const t = useT();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        return; // stays locked while the test opens
      }
      if (res.status === 402) {
        router.push("/pricing");
        return;
      }
      setError(data?.error || "Couldn't open the test. Try again.");
    } catch {
      setError("Network error. Check your connection and try again.");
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
        <p role="alert" className="max-w-56 text-right text-small text-danger">
          {t(error)}
        </p>
      )}
    </div>
  );
}
