import type { Metadata } from "next";
import { BrandBar } from "@/components/auth/auth-shell";
import { LinkButton } from "@/components/ui/button";
import { getT, pageMeta } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await pageMeta("Account deleted")()), robots: { index: false } };
}

export default async function AccountDeletedPage() {
  const t = await getT();
  return (
    <div className="flex flex-1 flex-col">
      <BrandBar />
      <main className="page flex flex-1 flex-col items-center justify-center gap-8 py-24 text-center">
        <div>
          <h1 className="text-title-1 text-foreground">{t("Your account is deleted")}</h1>
          <p className="mx-auto mt-2 max-w-md text-body text-muted">
            {t("Your answers, scores and messages to the tutor are gone. Good luck with your interview.")}
          </p>
        </div>
        <LinkButton href="/" variant="secondary">
          {t("Go to the home page")}
        </LinkButton>
      </main>
    </div>
  );
}
