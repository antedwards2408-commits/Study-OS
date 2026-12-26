import { HearIcon } from "@/components/exam/speech";
import { findHelp, type Help } from "@/lib/exam/help";
import { LANGUAGES, direction } from "@/lib/i18n/languages";
import { getT } from "@/lib/i18n/server";
import { cn } from "@/lib/utils";

/** The meaning of an official text in the reader's language, for pages made on the server. */
export async function OwnWords({
  help,
  text,
  source = false,
  className,
}: {
  help: Help | null;
  text: string;
  /** Says who translated it, and can read it aloud. */
  source?: boolean;
  className?: string;
}) {
  const t = await getT();
  const found = findHelp(help, text);
  if (!found || found.text === text) return null;
  return (
    <>
      <span className={cn("flex items-start gap-2", className)}>
        <span lang={LANGUAGES[t.lang].tag} dir={direction(t.lang)} className="min-w-0">
          {found.text}
        </span>
        {source && <HearIcon text={found.text} lang={t.lang} />}
      </span>
      {source && (
        <span className="block text-caption font-normal text-muted">
          {found.official ? t("Official USCIS translation") : t("Our translation, not official")}
        </span>
      )}
    </>
  );
}
