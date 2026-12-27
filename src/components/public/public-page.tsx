import type { ReactNode } from "react";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { getSessionUser } from "@/lib/supabase/session-user";
import { cn } from "@/lib/utils";

/** A page with the site's header and footer around it. */
export async function PublicPage({ children, className }: { children: ReactNode; className?: string }) {
  const user = await getSessionUser();
  return (
    <div className="public-page flex flex-1 flex-col">
      <SiteHeader signedIn={user !== null} />
      <main className={cn("page w-full flex-1 [--main-top:48px] pt-12 pb-16 md:pt-16 md:pb-24", className)}>{children}</main>
      <SiteFooter />
    </div>
  );
}

/** Link inside a sentence. */
export const linkClass = "text-brand-text underline underline-offset-4";
