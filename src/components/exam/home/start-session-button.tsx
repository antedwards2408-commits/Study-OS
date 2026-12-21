"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type StartSessionMode = "diagnostic" | "simulation" | "practice" | "daily";

/**
 * Starts an exam session via POST /api/exam/sessions and navigates to the
 * session runner at /exam/session/{sessionId}.
 */
export function StartSessionButton({
  mode,
  categoryId,
  variant = "primary",
  size = "sm",
  className,
  children,
}: {
  mode: StartSessionMode;
  categoryId?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/exam/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(categoryId ? { mode, categoryId } : { mode }),
      });
      const body = (await res.json().catch(() => null)) as
        | { sessionId?: string; error?: string }
        | null;
      if (!res.ok || !body?.sessionId) {
        throw new Error(body?.error || "Couldn't start the session. Please try again.");
      }
      router.push(`/exam/session/${body.sessionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the session.");
      setPending(false);
    }
  }

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <Button type="button" variant={variant} size={size} onClick={start} disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
        {children}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
