import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandBar } from "@/components/auth/auth-shell";
import { JoinButton } from "@/components/groups/join-button";
import { LinkButton } from "@/components/ui/button";
import { getPaidWindow } from "@/lib/billing/access";
import { getGroupByCode } from "@/lib/groups";
import { getT, pageMeta } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await pageMeta("Join your group")()), robots: { index: false } };
}

/** Where the link of a group leads. */
export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const [t, group, user] = await Promise.all([getT(), params.then((p) => getGroupByCode(p.code)), getSessionUser()]);

  // Access that ends, such as the free days, is no reason not to take a place.
  const access = user && (await getPaidWindow(await createClient(), user.id));
  if (access?.isPaid && access.endsAt === null)
    return (
      <Shell title={t("You have full access")} actions={<LinkButton href="/exam">{t("Start studying")}</LinkButton>}>
        {t("There is nothing to do here. You don't need a place in the group.")}
      </Shell>
    );
  if (!group)
    return (
      <Shell title={t("This link doesn't work")} actions={<LinkButton href="/">{t("Go to the home page")}</LinkButton>}>
        {t("Check that you have the whole link, or ask the person who gave it to you.")}
      </Shell>
    );
  if (group.full)
    return (
      <Shell title={t("All places are taken")} actions={<LinkButton href="/">{t("Go to the home page")}</LinkButton>}>
        {t("Ask the person who gave you the link. Until then, practice test 1 is free with an account.")}
      </Shell>
    );

  const here = encodeURIComponent(`/join/${group.code}`);
  return (
    <Shell
      title={t.rich("{name} gives you full access", { name: <bdi>{group.name}</bdi> })}
      actions={
        user ? (
          <JoinButton code={group.code} />
        ) : (
          <>
            <LinkButton href={`/sign-up?next=${here}`} size="lg">
              {t("Create an account")}
            </LinkButton>
            <LinkButton href={`/sign-in?next=${here}`} size="lg" variant="secondary">
              {t("Sign in")}
            </LinkButton>
          </>
        )
      }
    >
      {t("Practice for the US citizenship test: every official question, practice tests and mock interviews. It costs you nothing. Your group doesn't see your answers or scores.")}
    </Shell>
  );
}

function Shell({ title, children, actions }: { title: ReactNode; children: ReactNode; actions: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <BrandBar />
      <main className="page flex flex-1 flex-col items-center justify-center py-24 text-center">
        <h1 className="max-w-xl text-title-1 text-balance wrap-anywhere text-foreground">{title}</h1>
        <p className="mx-auto mt-4 max-w-md text-body text-muted">{children}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>
      </main>
    </div>
  );
}
