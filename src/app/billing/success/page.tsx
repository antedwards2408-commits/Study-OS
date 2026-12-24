import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandBar } from "@/components/auth/auth-shell";
import { LinkButton } from "@/components/ui/button";
import { CheckAgainButton } from "@/components/billing/check-again-button";
import { daysLeft } from "@/components/billing/plan-label";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/billing/access";

export const metadata: Metadata = {
  title: "Full access - StudyOS",
  robots: { index: false },
};

export default async function CheckoutSuccessPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  if (!auth.user) {
    return (
      <Shell
        title="Sign in to see your access"
        actions={<LinkButton href="/sign-in?next=/billing/success">Sign in</LinkButton>}
      >
        Use the account you bought it with.
      </Shell>
    );
  }

  const access = await getAccess(supabase, auth.user.id);

  if (!access.isPaid) {
    return (
      <Shell
        title="Confirming your payment"
        actions={
          <>
            <CheckAgainButton />
            <LinkButton href="/billing" variant="secondary">
              Billing
            </LinkButton>
          </>
        }
      >
        This usually takes a few seconds. You don&apos;t need to pay again.
      </Shell>
    );
  }

  const days = daysLeft(access.endsAt);

  return (
    <Shell
      title="You have full access"
      actions={
        <>
          <LinkButton href="/exam">Start studying</LinkButton>
          <LinkButton href="/billing" variant="secondary">
            Billing
          </LinkButton>
        </>
      }
    >
      Every question and every practice exam is open
      {days !== null && ` for ${days} ${days === 1 ? "day" : "days"}`}. You won&apos;t be charged again. Your
      receipt comes by email.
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
