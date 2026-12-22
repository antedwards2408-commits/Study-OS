import type { Metadata } from "next";
import { CheckCircle2, Clock, LogIn } from "lucide-react";
import { SiteHeader } from "@/components/marketing/site-header";
import { SiteFooter } from "@/components/marketing/site-footer";
import { LinkButton } from "@/components/ui/button";
import { AccessBadge } from "@/components/billing/access-badge";
import { createClient } from "@/lib/supabase/server";
import { getAccess } from "@/lib/billing/access";

export const metadata: Metadata = {
  title: "Thank you - StudyOS",
  robots: { index: false },
};

export default async function CheckoutSuccessPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const access = auth.user ? await getAccess(supabase, auth.user.id) : null;
  const active = Boolean(access?.isPaid);

  if (!auth.user) {
    return (
      <Shell>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
          <LogIn className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
          Sign in to see your pass
        </h1>
        <p className="mt-3 text-muted">
          If you just completed a purchase, sign in with the same account to
          check that your pass is active.
        </p>
        <div className="mt-8 flex justify-center">
          <LinkButton href="/sign-in" size="lg">
            Sign in
          </LinkButton>
        </div>
      </Shell>
    );
  }

  if (!active || !access) {
    return (
      <Shell>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-warning">
          <Clock className="h-7 w-7" aria-hidden />
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
          Confirming your payment…
        </h1>
        <p className="mt-3 text-muted">
          This usually takes just a few seconds after checkout. Refresh in a
          moment to see your pass.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          {/* A full reload so the server re-checks access. */}
          <a
            href="/billing/success"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-base font-medium text-white shadow-sm transition-colors hover:bg-brand-light"
          >
            Refresh status
          </a>
          <LinkButton href="/billing" variant="secondary" size="lg">
            View billing
          </LinkButton>
        </div>
        <p className="mt-6 text-xs text-muted">
          Still not active after a few minutes? Contact support and we&apos;ll
          sort it out.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-success">
        <CheckCircle2 className="h-7 w-7" aria-hidden />
      </div>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
        Thank you - your pass is active
      </h1>
      <p className="mt-3 text-muted">Unlimited practice questions are unlocked.</p>
      <div className="mt-4 flex justify-center">
        <AccessBadge plan={access.plan} isPaid={access.isPaid} endsAt={access.endsAt} />
      </div>
      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <LinkButton href="/dashboard" size="lg">
          Start studying
        </LinkButton>
        <LinkButton href="/billing" variant="secondary" size="lg">
          View billing
        </LinkButton>
      </div>
      <p className="mt-6 text-xs text-muted">
        A receipt has been emailed to you. One-time payment - your pass will
        not renew automatically.
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-border bg-surface p-8 text-center shadow-sm">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
