"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { useT } from "@/components/i18n/lang-provider";
import { Button } from "@/components/ui/button";

const noSubscription = () => () => {};

/** Ways to send a link on: the phone's own share menu, WhatsApp, or copy. */
export function ShareButtons({ url, text, primary = false }: { url: string; text: string; primary?: boolean }) {
  const t = useT();
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const canShare = useSyncExternalStore(noSubscription, () => typeof navigator.share === "function", () => false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {canShare && (
          <Button
            type="button"
            variant={primary ? "primary" : "secondary"}
            // Closing the share menu without choosing counts as an error there.
            onClick={() => navigator.share({ text, url }).catch(() => {})}
          >
            <Share2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
            {t("Share")}
          </Button>
        )}
        <Button type="button" variant={primary && !canShare ? "primary" : "secondary"} onClick={copy}>
          {copied === "yes" ? (
            <Check className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          ) : (
            <Copy className="h-5 w-5" strokeWidth={1.5} aria-hidden />
          )}
          {copied === "yes" ? t("Copied") : t("Copy link")}
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="press btn inline-flex min-h-11 items-center justify-center rounded-full bg-fill px-5 py-2 text-body font-medium text-foreground hover:bg-fill-strong"
        >
          {t("Send on WhatsApp")}
        </a>
      </div>
      <p aria-live="polite" className="mt-3 text-small wrap-anywhere text-muted">
        {copied === "no" ? t("Copying didn't work. Here is the link: {url}", { url }) : <span dir="ltr">{url}</span>}
        {copied === "yes" && <span className="sr-only">{t("Copied")}</span>}
      </p>
    </div>
  );
}
