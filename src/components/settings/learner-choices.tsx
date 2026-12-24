"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { inputBorder, inputClass } from "@/components/ui/field";
import { saveLearnerSettings } from "@/lib/actions/learner";
import { HOME_STATES } from "@/lib/gov/states";
import { cn } from "@/lib/utils";

type Status = { kind: "idle" | "saved" } | { kind: "error"; message: string };

function StatusLine({ pending, status }: { pending: boolean; status: Status }) {
  return (
    <p
      role="status"
      className={cn("mt-2 min-h-5 text-small", status.kind === "error" ? "text-danger" : "text-success")}
    >
      {pending ? (
        <span className="text-muted">Saving…</span>
      ) : status.kind === "error" ? (
        status.message
      ) : status.kind === "saved" ? (
        "Saved"
      ) : (
        ""
      )}
    </p>
  );
}

/** Picks the state people live in. Saves on change and shows its answers. */
export function StatePicker({ value }: { value: string | null }) {
  const id = useId();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  function change(code: string) {
    start(async () => {
      const result = await saveLearnerSettings({ state: code || null }).catch(() => ({ ok: false as const }));
      setStatus(
        result.ok
          ? { kind: "saved" }
          : { kind: "error", message: "We couldn't remember your state, but here are its answers." },
      );
      // In the address too, so the page works even when saving doesn't.
      router.replace(code ? `/state?of=${code}` : "/state", { scroll: false });
    });
  }

  return (
    <div className="max-w-sm">
      <label htmlFor={id} className="mb-2 block text-small font-medium text-foreground">
        Where do you live?
      </label>
      <select
        id={id}
        defaultValue={value ?? ""}
        onChange={(e) => change(e.target.value)}
        className={cn(inputClass, inputBorder(false))}
      >
        <option value="">Pick your state</option>
        {HOME_STATES.map((s) => (
          <option key={s.code} value={s.code}>
            {s.name}
          </option>
        ))}
      </select>
      <StatusLine pending={pending} status={status} />
    </div>
  );
}

/** Language of the extra help. */
export function LanguageChoice({ value }: { value: "en" | "es" }) {
  const id = useId();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  return (
    <div className="max-w-sm">
      <label htmlFor={id} className="mb-2 block text-small font-medium text-foreground">
        Extra help in
      </label>
      <select
        id={id}
        defaultValue={value}
        onChange={(e) => {
          const language = e.target.value as "en" | "es";
          start(async () => {
            const result = await saveLearnerSettings({ language }).catch(() => ({
              ok: false as const,
              error: "That didn't save. Try again.",
            }));
            setStatus(result.ok ? { kind: "saved" } : { kind: "error", message: result.error });
          });
        }}
        className={cn(inputClass, inputBorder(false))}
      >
        <option value="en">English only</option>
        <option value="es" lang="es">
          Español
        </option>
      </select>
      <StatusLine pending={pending} status={status} />
    </div>
  );
}

/** Daily email on or off. */
export function EmailReminders({ value }: { value: boolean }) {
  const [on, setOn] = useState(value);
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  return (
    <div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body text-foreground">
        <input
          type="checkbox"
          checked={on}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setOn(next);
            start(async () => {
              const result = await saveLearnerSettings({ emailReminders: next }).catch(() => ({
                ok: false as const,
                error: "That didn't save. Try again.",
              }));
              if (!result.ok) setOn(!next);
              setStatus(result.ok ? { kind: "saved" } : { kind: "error", message: result.error });
            });
          }}
          className="h-5 w-5 shrink-0 accent-brand"
        />
        Email me on days I haven&apos;t studied yet
      </label>
      <StatusLine pending={pending} status={status} />
    </div>
  );
}
