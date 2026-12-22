"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { inputBorder, inputClass } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";

type Mode = "pdf" | "text";

const MODES: { value: Mode; label: string }[] = [
  { value: "pdf", label: "PDF" },
  { value: "text", label: "Paste notes" },
];

const MAX_PDF_BYTES = 25 * 1_048_576;

/** Parses a JSON body without throwing on an empty or HTML error page from the platform. */
async function readJson(res: Response): Promise<{ error?: string }> {
  const raw = await res.text();
  try {
    return raw ? (JSON.parse(raw) as { error?: string }) : {};
  } catch {
    return { error: res.ok ? undefined : `Server error (HTTP ${res.status}). Please try again.` };
  }
}

/**
 * Client-side upload form for the materials list. Posts FormData to the
 * upload Route Handler via fetch so we can show a real "processing..."
 * state (PDF extraction + topic inference can take a few seconds) and then
 * refresh the server-rendered list on success.
 */
export function UploadForm({ courseId, onUploaded, onBusyChange }: {
  courseId: string;
  onUploaded?: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>("pdf");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (!title.trim()) {
      setError("Give this material a title.");
      return;
    }
    if (mode === "pdf" && !file) {
      setError("Choose a PDF file to upload.");
      return;
    }
    if (mode === "text" && !text.trim()) {
      setError("Paste some notes first.");
      return;
    }

    if (mode === "pdf" && file && file.size > MAX_PDF_BYTES) {
      setError(`That PDF is ${(file.size / 1_048_576).toFixed(1)} MB. The limit is 25 MB.`);
      return;
    }

    setBusy(true);
    onBusyChange?.(true);
    try {
      let storagePath: string | undefined;

      if (mode === "pdf" && file) {
        // Upload straight to Storage from the browser so large PDFs never
        // pass through the serverless function's request-size limit.
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("You're signed out. Sign in again and retry.");

        const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-120) || "material.pdf";
        storagePath = `${user.id}/${crypto.randomUUID()}/${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("materials")
          .upload(storagePath, file, { contentType: "application/pdf" });
        if (uploadError) throw new Error(`File upload failed: ${uploadError.message}`);
      }

      const res = await fetch("/api/materials/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_id: courseId,
          title: title.trim(),
          type: mode,
          storage_path: storagePath,
          text: mode === "text" ? text : undefined,
        }),
      });

      const data = await readJson(res);
      if (!res.ok) {
        throw new Error(data.error ?? `Upload failed (HTTP ${res.status})`);
      }

      setTitle("");
      setText("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onBusyChange?.(false);
      onUploaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
      onBusyChange?.(false);
      // Also after a failure: the server may have kept the material, marked as failed.
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <fieldset disabled={busy} className="grid grid-cols-2 gap-1 rounded-xl bg-fill p-1">
        <legend className="sr-only">What are you adding?</legend>
        {MODES.map(({ value, label }) => (
          <label
            key={value}
            className={cn(
              "flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-body text-foreground transition-colors duration-(--dur-fast)",
              "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand-text",
              mode === value && "bg-surface font-medium",
            )}
          >
            <input
              type="radio"
              name="material-mode"
              checked={mode === value}
              onChange={() => {
                setMode(value);
                setFile(null); // the file input is remounted empty
                setError(null);
              }}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="material-title" className="text-small font-medium text-foreground">
          Title
        </label>
        <input
          id="material-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
          autoComplete="off"
          className={cn(inputClass, inputBorder(!!error && !title.trim()), "disabled:opacity-60")}
        />
      </div>

      {mode === "pdf" ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="material-file" className="text-small font-medium text-foreground">
            PDF, up to 25 MB
          </label>
          <input
            id="material-file"
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            disabled={busy}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-xl border border-border-control bg-surface p-1.5 text-small text-foreground file:mr-3 file:h-9 file:cursor-pointer file:rounded-lg file:border-0 file:bg-fill file:px-4 file:font-medium file:text-foreground disabled:opacity-60"
          />
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor="material-text" className="text-small font-medium text-foreground">
            Notes
          </label>
          <textarea
            id="material-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            disabled={busy}
            className={cn(inputClass, inputBorder(!!error && !!title.trim() && !text.trim()), "h-auto py-3 disabled:opacity-60")}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-small text-danger">
          {error}
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" aria-disabled={busy} aria-busy={busy}>
          {busy ? "Adding…" : "Add material"}
        </Button>
        <p role="status" className="text-small text-muted">
          {busy && "Reading the text and finding topics. Keep this page open."}
        </p>
      </div>
    </form>
  );
}
