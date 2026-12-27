import { PageTop } from "@/components/ui/page-top";
import Link from "next/link";
import { Listen } from "@/components/listen/listen";
import { readWithFullAccess } from "@/lib/billing/gate";
import { loadLatestResults } from "@/lib/exam/bank";
import { getListenItems } from "@/lib/exam/listen";
import { getActiveTest } from "@/lib/exam/queries";
import { getT, pageMeta } from "@/lib/i18n/server";
import { getLearnerSettings } from "@/lib/learner/settings";

export const generateMetadata = pageMeta("Listen");

export default async function ListenPage() {
  const t = await getT();
  const {
    user,
    data: [test, results, { state }],
  } = await readWithFullAccess((user, supabase) =>
    Promise.all([getActiveTest(supabase, user.id), loadLatestResults(supabase, user.id), getLearnerSettings()]),
  );
  const { items, left } = await getListenItems(test, results);

  return (
    <div className="flex flex-col gap-8">
      <PageTop title={t("Listen")} picture="tiles">
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("You hear a question, get time to say your answer, then hear the official one. It goes on by itself, also with the screen locked, so you can study on the way or at work.")}
        </p>
        <p className="mt-2 max-w-prose text-body text-foreground">
          {t("Driving? Press play before you go, and leave the phone alone on the road.")}
        </p>
      </PageTop>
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
