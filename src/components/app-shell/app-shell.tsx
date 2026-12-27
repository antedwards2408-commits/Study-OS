import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { hasFullAccess } from "@/lib/billing/gate";
import { Sidebar, MobileTabBar } from "@/components/app-shell/sidebar";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import { getT } from "@/lib/i18n/server";
import { LanguageMenu } from "@/components/i18n/language-menu";

/** The app's menu and header around a page. */
export async function AppShell({ children }: { children: ReactNode }) {
  const t = await getT();
  // Not awaited. If the lookup fails the menu shows no locks; each page still checks for itself.
  const paid = hasFullAccess().catch(() => true);
  return (
    <div className="flex min-h-dvh">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-small"
      >
        {t("Skip to content")}
      </a>

      <aside className="wood sticky top-0 hidden h-dvh w-58 shrink-0 lg:block">
        <Sidebar paid={paid} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="wood sticky top-0 z-30 flex h-14 items-center justify-between gap-2 px-4 sm:gap-4 md:px-8 lg:justify-end lg:px-12">
          <Link href="/start" className="font-name text-xl tracking-tight text-brand-text lining-nums min-[24rem]:text-2xl lg:hidden">
            {t("PassN400")}
          </Link>
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <span className="truncate text-small text-muted">
              {/* Suspended, so the name never holds up the page or its loading state. */}
              <Suspense>
                <DisplayName />
              </Suspense>
            </span>
            <LanguageMenu hint={false} />
            <SignOutButton className="hidden shrink-0 lg:block" />
          </div>
        </header>

        <main id="content" tabIndex={-1} className="page flex-1 [--main-top:24px] pt-6 pb-28 outline-none md:pt-8 lg:pb-16">
          {children}
        </main>
      </div>

      <div className="wood fixed inset-x-0 bottom-0 z-30 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden">
        <MobileTabBar paid={paid} />
      </div>
    </div>
  );
}

async function DisplayName() {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("full_name, email").eq("id", user.id).single();
  return profile?.full_name || profile?.email || user.email;
}
