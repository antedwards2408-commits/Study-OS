import { PublicPage } from "@/components/public/public-page";
import { LinkButton } from "@/components/ui/button";
import { PageTop } from "@/components/ui/page-top";
import { getT } from "@/lib/i18n/server";

/** Any address the site doesn't have. */
export default async function NotFound() {
  const t = await getT();
  return (
    <PublicPage>
      <PageTop title={t("We can't find this page")} picture="papers">
        <div className="mt-5">
          <LinkButton href="/">{t("Go to the home page")}</LinkButton>
        </div>
      </PageTop>
    </PublicPage>
  );
}
