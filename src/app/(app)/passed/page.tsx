import { PageTop } from "@/components/ui/page-top";
import { redirect } from "next/navigation";
import { ReviewForm } from "@/components/passed/review-form";
import { ShareButtons } from "@/components/share-buttons";
import { Card } from "@/components/ui/card";
import { getT, pageMeta } from "@/lib/i18n/server";
import { getLearnerSettings } from "@/lib/learner/settings";
import { siteUrl } from "@/lib/site";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";

export const generateMetadata = pageMeta("I passed!");

async function loadReview(userId: string) {
  if (!isAdminConfigured()) return null;
  const { data, error } = await createAdminClient()
    .from("reviews")
    .select("first_name, home_state, message, may_publish")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) console.error("[passed] read failed", error.message);
  return data;
}

// Open to everyone who is signed in, with or without full access.
export default async function PassedPage() {
  const t = await getT();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const [review, settings, profile] = await Promise.all([
    loadReview(user.id),
    getLearnerSettings(),
    createClient().then((s) => s.from("profiles").select("full_name").eq("id", user.id).maybeSingle()),
  ]);

  return (
    <div className="flex flex-col gap-12">
      <PageTop title={t("You passed? Congratulations!")} picture="tiles">
        <p className="mt-2 max-w-prose text-body text-muted">
          {t("Years of waiting, weeks of studying, and you did it. Two small things help the people behind you.")}
        </p>
      </PageTop>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card className="sm:p-8">
          <ReviewForm
            saved={review !== null}
            initial={{
              firstName: review?.first_name ?? profile.data?.full_name?.trim().split(/\s+/)[0]?.slice(0, 40) ?? "",
              state: (review ? review.home_state : settings.state?.code) ?? "",
              message: review?.message ?? "",
              mayPublish: review?.may_publish ?? false,
            }}
          />
        </Card>
        <section aria-labelledby="share-title" className="border-t border-border pt-6">
          <h2 id="share-title" className="text-title-2 text-foreground">
            {t("Help a friend pass")}
          </h2>
          <p className="mt-1 mb-6 text-body text-muted">
            {t("Do you know someone who is waiting for their interview? Send them the link. Practice test 1 and one mock interview are free.")}
          </p>
          <ShareButtons
            url={siteUrl()}
            text={t("I passed my US citizenship test! I practiced with PassN400. The first practice test is free:")}
          />
        </section>
      </div>
    </div>
  );
}
