import Link from "next/link";
import { Listen } from "@/components/listen/listen";
import { requireFullAccess } from "@/lib/billing/gate";
import { getListenItems } from "@/lib/exam/listen";
import { getActiveTest } from "@/lib/exam/queries";
import { getT, pageMeta } from "@/lib/i18n/server";
import { getLearnerSettings } from "@/lib/learner/settings";
import { trustedClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const generateMetadata = pageMeta("Listen");

export default async function ListenPage() {
  const t = await getT();
  const user = await requireFullAccess();
  const supabase = await createClient();
  const test = await getActiveTest(supabase, user.id);
  const [{ items, left }, { state }] = await Promise.all([
    getListenItems({ supabase, trusted: trustedClient(supabase), user }, test),
    getLearnerSettings(),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-title-1 text-foreground">{t("Listen")}</h1>
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("You hear a question, get time to say your answer, then hear the official one. It goes on by itself, also with the screen locked, so you can study on the way or at work.")}
        </p>
        <p className="mt-2 max-w-prose text-body text-foreground">
          {t("Driving? Press play before you go, and leave the phone alone on the road.")}
        </p>
      </div>
      {items.length > 0 ? (
        <Listen key={test.version} items={items} storageKey={`listen:${user.id}:${test.version}`} />
      ) : (
        <p className="text-body text-muted">{t("The official questions aren't loaded yet. Check back soon.")}</p>
      )}
      <p className="max-w-prose text-small text-muted">
        {t("Many questions have more than one right answer. You hear the first ones on the official list, as many as the officer asks for. The question bank shows all of them.")}
        {left > 0 && (
          <>
            {" "}
            {t.rich(
              state
                ? "We left out what we can't know for certain about where you live, such as your representative. {link}"
                : "{count} questions are left out because their answer depends on where you live. {link}",
              {
                count: left,
                link: (
                  <Link href="/state" className="text-brand-text underline underline-offset-4">
                    {state ? t("Your state") : t("Pick your state")}
                  </Link>
                ),
              },
            )}
          </>
        )}
      </p>
    </div>
  );
}
