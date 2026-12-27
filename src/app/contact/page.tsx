import { Card } from "@/components/ui/card";
import { PageTop } from "@/components/ui/page-top";
import { ContactForm } from "@/components/public/contact-form";
import { PublicPage, linkClass } from "@/components/public/public-page";
import { getT, pageMeta } from "@/lib/i18n/server";
import { supportEmail } from "@/lib/site";
import { getSessionUser } from "@/lib/supabase/session-user";
import { isTopic } from "@/lib/support/topics";

export const generateMetadata = pageMeta("Contact", "Ask PassN400 a question, or ask for a refund.");

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [t, { topic }, user] = await Promise.all([getT(), searchParams, getSessionUser()]);
  const address = supportEmail();
  return (
    <PublicPage>
      <PageTop title={t("Write to us")} picture="pen">
        <p className="mt-3 max-w-prose text-body text-muted">
          {t("A question, a refund, a group, or something that doesn't work: a person reads every message.")}
        </p>
      </PageTop>
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
        <div>
          {address && (
            <p className="mb-6 text-body text-foreground">
              {t.rich("Or send an email to {email}.", {
                email: (
                  <a href={`mailto:${address}`} dir="ltr" className={linkClass}>
                    {address}
                  </a>
                ),
              })}
            </p>
          )}
          <p className="max-w-prose text-small text-muted">
            {t("We can't answer questions about your own immigration case. Ask a lawyer or an accredited representative.")}
          </p>
        </div>
        <Card className="sm:p-8">
          <ContactForm topic={isTopic(topic) ? topic : "question"} email={user?.email ?? ""} />
        </Card>
      </div>
    </PublicPage>
  );
}
