import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { RowLink, RowList, Section } from "@/components/ui/list";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import { ProfileForm } from "@/components/settings/profile-form";

export const metadata: Metadata = {
  title: "Settings - StudyOS",
};

export default async function SettingsPage() {
  const supabase = await createClient();
  const user = await getSessionUser();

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
      <h1 className="text-title-1 text-foreground">Settings</h1>

      <Section title="Profile">
        <div className="flex max-w-md flex-col gap-6 border-t border-border pt-6">
          <ProfileForm initialFullName={fullName} />
          <div>
            <p className="text-small font-medium text-foreground">Email</p>
            <p className="mt-1 text-body wrap-anywhere text-muted">{email}</p>
          </div>
        </div>
      </Section>

      <Section title="Account">
        <RowList>
          <RowLink href="/exam#plan-settings" title="Test version, interview date and study time" meta="On your Exam prep page" />
          <RowLink href="/billing" title="Billing" meta="Your plan and passes" />
          <li className="flex min-h-14 items-center justify-between gap-4 py-3">
            <div>
              <p className="text-body font-medium text-foreground">Sign out</p>
              <p className="mt-1 text-small text-muted">Other devices can take up to an hour to sign out.</p>
            </div>
            <SignOutButton className="min-h-11 shrink-0 font-medium" />
          </li>
          <li className="py-4">
            <p className="text-body font-medium text-foreground">Delete account</p>
            <p className="mt-1 text-small text-muted">You can&apos;t do this in the app yet.</p>
          </li>
        </RowList>
      </Section>
    </div>
  );
}
