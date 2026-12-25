import Link from "next/link";
import { LegalPage } from "@/components/public/legal-page";
import { linkClass } from "@/components/public/public-page";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Refunds", "If you are not satisfied with PassN400, you get a full refund.");

export default async function RefundsPage() {
  const t = await getT();
  return (
    <LegalPage
      title={t("Refunds")}
      summary={t("If you are not satisfied with PassN400 or with our service, you get a full refund. No pressure.")}
      sections={[
        {
          title: t("How to ask"),
          text: [
            t.rich("Write to us on the {link} and choose “A refund”. Use the email address you paid with, so we can find your payment. You don't have to give a reason.", {
              link: (
                <Link href="/contact?topic=refund" className={linkClass}>
                  {t("contact page")}
                </Link>
              ),
            }),
          ],
        },
        {
          title: t("What happens then"),
          list: true,
          text: [
            t("You get back everything you paid, to the card or account you paid with. Your bank may need a few days to show it."),
            t("Your full access ends. Your account stays, and practice test 1 is still free."),
            t("For a group, the full access of everyone who joined it ends too."),
          ],
        },
        {
          title: t("Who sends the money"),
          text: [
            t("Paddle sells PassN400 for us and takes the payment, so the refund comes from Paddle. This rule doesn't take away any right the law gives you."),
          ],
        },
      ]}
    />
  );
}
