"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BankFilter } from "@/types/exam";
import { useT } from "@/components/i18n/lang-provider";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

/**
 * Creates an exam session (POST /api/exam/sessions) and routes to the runner.
 * Guarded against double clicks; surfaces API errors inline.
 */
export function StartSessionButton({
  mode,
  categoryId,
  count,
  senior = false,
  show,
  disabled = false,
  label,
  children,
  variant = "primary",
  size = "md",
  className,
}: {
  mode: "diagnostic" | "daily" | "practice";
  categoryId?: string;
  /** Number of questions to request (practice/daily); omitted = server default. */
  count?: number;
  /** Practice only: limit the set to the 65/20 list. */
  senior?: boolean;
  /** Practice only: limit the set by the learner's latest answers. */
  show?: BankFilter;
  disabled?: boolean;
  /** Button text; `children` takes precedence when both are given. */
  label?: string;
  children?: React.ReactNode;
  variant?: Variant;
  size?: Size;
  className?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  async function start() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/exam/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ...(categoryId ? { categoryId } : {}),
          ...(typeof count === "number" ? { count } : {}),
          ...(senior ? { senior } : {}),
          ...(show && show !== "all" ? { show } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { sessionId?: string; error?: string }
        | null;
      if (res.status === 402) {
        router.push("/pricing");
        return;
      }
      if (!res.ok || !data?.sessionId) {
        throw new Error(data?.error || "Could not start the session.");
      }
      router.push(`/exam/session/${data.sessionId}`);
      // Keep the button locked while navigating.
    } catch (err) {
      lock.current = false;
      setPending(false);
      setError(
        err instanceof TypeError
          ? "Network error. Check your connection and try again."
          : err instanceof Error
            ? err.message
            : "Could not start the session.",
      );
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={start}
        disabled={pending || disabled}
        aria-busy={pending}
      >
        {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {children ?? label ?? t("Start")}
      </Button>
      {error && (
        <p role="alert" className="max-w-40 text-small text-danger">
          {t(error)}
        </p>
      )}
    </div>
  );
}
