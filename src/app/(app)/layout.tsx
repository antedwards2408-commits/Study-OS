import type { ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Sidebar, MobileTabBar } from "@/components/app-shell/sidebar";
import { SignOutButton } from "@/components/app-shell/sign-out-button";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  let displayName = auth.user?.email ?? "";
  if (auth.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", auth.user.id)
      .single();
    displayName = profile?.full_name || profile?.email || displayName;
  }

  return (
    <div className="flex min-h-dvh">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-small"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-58 shrink-0 border-r border-border lg:block">
        <Sidebar />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bar sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border px-4 md:px-8 lg:justify-end lg:px-12">
          <Link href="/exam" className="text-title-3 text-foreground lg:hidden">
            StudyOS
          </Link>
          <div className="flex min-w-0 items-center gap-4">
            <span className="truncate text-small text-muted">{displayName}</span>
            <SignOutButton className="hidden shrink-0 lg:block" />
          </div>
        </header>

        <main
          id="content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1216px] flex-1 px-4 pt-6 pb-28 outline-none md:px-8 md:pt-8 lg:px-12 lg:pb-16"
        >
          {children}
        </main>
      </div>

      <div className="bar fixed inset-x-0 bottom-0 z-30 border-t border-border pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] lg:hidden">
        <MobileTabBar />
      </div>
    </div>
  );
}
