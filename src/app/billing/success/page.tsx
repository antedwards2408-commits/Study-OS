import type { Metadata } from "next";
import { CheckCircle2, Clock } from "lucide-react";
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

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-border bg-surface p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-green-50 text-success">
            <CheckCircle2 className="h-7 w-7" aria-hidden />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
            Thank you - payment received
          </h1>

          {active && access ? (
            <>
              <p className="mt-3 text-muted">
                Your pass is active. Unlimited questions, simulations and your
                readiness score are unlocked.
              </p>
              <div className="mt-4 flex justify-center">
                <AccessBadge plan={access.plan} isPaid={access.isPaid} endsAt={access.endsAt} />
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-muted">
                We&apos;re activating your pass. This usually takes just a few
                seconds after payment is confirmed.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-sm text-warning">
                <Clock className="h-4 w-4" aria-hidden />
                Still processing
              </div>
              <div className="mt-5 flex justify-center">
                {/* A plain link re-requests the page so the server re-checks access. */}
                <a
                  href="/billing/success"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-slate-50"
                >
                  Refresh status
                </a>
              </div>
            </>
          )}

          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <LinkButton href="/dashboard" size="lg">
              Start studying
            </LinkButton>
            <LinkButton href="/billing" variant="secondary" size="lg">
              View billing
            </LinkButton>
          </div>

          <p className="mt-6 text-xs text-muted">
            A receipt has been emailed to you. One-time payment - your pass
            will not renew automatically.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
