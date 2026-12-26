import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { RowLink, RowList, Section } from "@/components/ui/list";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import { EmailReminders, LanguageChoice } from "@/components/settings/learner-choices";
import { hasFullAccess } from "@/lib/billing/gate";
import { getOwnGroups } from "@/lib/groups";
import { getLearnerSettings } from "@/lib/learner/settings";
import { remindersConfigured } from "@/lib/reminders/email";
import { DeleteAccount } from "@/components/settings/delete-account";
import { ProfileForm } from "@/components/settings/profile-form";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta("Settings");

export default async function SettingsPage() {
  const t = await getT();
  const supabase = await createClient();
  const user = await getSessionUser();

  const [settings, paid, groups] = await Promise.all([getLearnerSettings(), hasFullAccess(), user ? getOwnGroups(user.id) : []]);
  let email = user?.email ?? "";
  let fullName = "";

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("email, full_name")
      .eq("id", user.id)
      .single();
    if (profile) {
      email = profile.email;
      fullName = profile.full_name ?? "";
    }
  }

  return (
    <div className="flex max-w-[720px] flex-col gap-12">
      <h1 className="text-title-1 text-foreground">{t("Settings")}</h1>

      <Section title={t("Profile")}>
        <div className="flex max-w-md flex-col gap-6 border-t border-border pt-6">
          <ProfileForm initialFullName={fullName} />
          <div>
            <p className="text-small font-medium text-foreground">{t("Email")}</p>
            <p className="mt-1 text-body wrap-anywhere text-muted">{email}</p>
          </div>
        </div>
      </Section>

      {/* Spanish help and the daily plan the reminders lead to come with full access. */}
      {paid && (
        <Section
          title={t("Extra help in Spanish")}
          description={t("The test is in English. With this on, questions get a button with the official USCIS Spanish text, and the tutor explains in Spanish. Practice tests stay in English.")}
        >
          <div className="border-t border-border pt-6">
            <LanguageChoice value={settings.language} />
          </div>
        </Section>
      )}

      {paid && (
        <Section title={t("Reminders")} description={t("A study slot every day until your interview.")}>
          <div className="flex flex-col items-start gap-4 border-t border-border pt-6">
            {/* A plain link: this is a file, not a page. */}
            <a
              href="/api/calendar"
              download
              className="press btn inline-flex min-h-11 items-center justify-center rounded-full bg-fill px-5 py-2 text-body font-medium text-foreground hover:bg-fill-strong"
            >
              {t("Add to my calendar")}
            </a>
            <p className="text-small text-muted">
              {t("Your phone or computer then reminds you at 6 pm. You can move the time in your calendar.")}
            </p>
            {remindersConfigured() && <EmailReminders value={settings.emailReminders} />}
          </div>
        </Section>
      )}

      <Section title={t("Account")}>
        <RowList>
          {paid ? (
            <>
              <RowLink href="/exam#plan-settings" title={t("Test version, interview date and study time")} meta={t("On your Exam prep page")} />
              <RowLink href="/state" title={t("Your state")} meta={settings.state?.name ?? t("Not picked yet")} />
            </>
          ) : (
            <RowLink href="/practice-tests" title={t("Test version")} meta={t("On your Practice tests page")} />
          )}
          <RowLink href="/billing" title={t("Billing")} meta={t("Your plan")} />
          <RowLink href="/contact" title={t("Contact")} meta={t("Questions, refunds, or something that doesn't work")} />
          <li className="flex min-h-14 items-center justify-between gap-4 py-3">
            <div>
              <p className="text-body font-medium text-foreground">{t("Sign out")}</p>
              <p className="mt-1 text-small text-muted">{t("Other devices can take up to an hour to sign out.")}</p>
            </div>
            <SignOutButton className="min-h-11 shrink-0 font-medium" />
          </li>
          <li className="flex min-h-14 items-center justify-between gap-4 py-3">
            <div>
              <p className="text-body font-medium text-foreground">{t("Delete account")}</p>
              <p className="mt-1 text-small text-muted">{t("Your account and everything in it, for good.")}</p>
            </div>
            <DeleteAccount userId={user?.id ?? ""} paid={paid} group={groups.some((g) => !g.closed)} />
          </li>
        </RowList>
      </Section>
    </div>
  );
}
