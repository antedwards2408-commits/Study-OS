import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandBar } from "@/components/auth/auth-shell";
import { LinkButton } from "@/components/ui/button";
import { CheckAgainButton } from "@/components/billing/check-again-button";
import { daysLeft } from "@/components/billing/plan-label";
import { getOwnGroups } from "@/lib/groups";
import { createClient } from "@/lib/supabase/server";
import { getPaidWindow } from "@/lib/billing/access";
import { getT, pageMeta } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await pageMeta("Full access")()), robots: { index: false } };
}

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const t = await getT();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return (
      <Shell
        title={t("Sign in to see your access")}
        actions={<LinkButton href="/sign-in?next=/billing/success">{t("Sign in")}</LinkButton>}
      >
        {t("Use the account you bought it with.")}
      </Shell>
    );
  }

  // Paddle's checkout adds the payment to the address, so we can say what came of this one.
  const { txn } = await searchParams;
  const [access, groups, bought] = await Promise.all([
    getPaidWindow(supabase, auth.user.id),
    getOwnGroups(auth.user.id),
    typeof txn === "string"
      ? supabase.from("entitlements").select("id").eq("user_id", auth.user.id).eq("external_ref", txn).maybeSingle()
      : null,
  ]);
  const group = typeof txn === "string" ? groups.find((g) => g.txn === txn) : groups.find((g) => !g.closed);
  const arrived = typeof txn !== "string" || group !== undefined || !!bought?.data;

  if (group && (typeof txn === "string" || !access.isPaid)) {
    return (
      <Shell title={t("Your group is ready")} actions={<LinkButton href="/billing">{t("Get the link to share")}</LinkButton>}>
        {t("Share one link with your people. Your receipt comes by email.")}
      </Shell>
    );
  }

  if (!access.isPaid || !arrived) {
    return (
      <Shell
        title={t("Confirming your payment")}
        actions={<CheckAgainButton />}
      >
        {t("This usually takes a few seconds. You don't need to pay again.")}
      </Shell>
    );
  }

  const days = daysLeft(access.endsAt);

  return (
    <Shell
      title={t("You have full access")}
      actions={
        <>
          <LinkButton href="/exam">{t("Start studying")}</LinkButton>
          <LinkButton href="/billing" variant="secondary">
            {t("Billing")}
          </LinkButton>
        </>
      }
    >
      {days === null
        ? t("Every question and every practice test is open.")
        : days === 1
          ? t("Every question and every practice test is open for 1 day.")
          : t("Every question and every practice test is open for {days} days.", { days })}{" "}
      {t("You won't be charged again. Your receipt comes by email.")}
    </Shell>
  );
}

function Shell({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <BrandBar />
      <main className="page flex flex-1 flex-col items-center justify-center py-24 text-center">
        <div role="status">
          <h1 className="text-title-1 text-foreground">{title}</h1>
          <p className="mx-auto mt-2 max-w-md text-body text-muted">{children}</p>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>
      </main>
    </div>
  );
}
