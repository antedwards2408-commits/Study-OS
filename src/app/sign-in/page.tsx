import { AuthLink, AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { GoogleButton, GoogleReturnError } from "@/components/auth/google-button";
import { safeNext } from "@/lib/safe-next";
import { isGoogleEnabled } from "@/lib/supabase/auth-settings";
import { getT, pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta(
  "Sign in",
  "Sign in to PassN400 to continue preparing for the civics test.",
);

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[]; email?: string | string[] }>;
}) {
  const t = await getT();
  const [params, google] = await Promise.all([searchParams, isGoogleEnabled()]);
  const next = safeNext(params.next);
  return (
    <AuthShell
      title={t("Sign in")}
      description={t("Your plan and progress are saved in your account.")}
      footer={
        <>
          {t.rich("New here? {link}", {
            link: <AuthLink href={`/sign-up?next=${encodeURIComponent(next)}`}>{t("Create an account")}</AuthLink>,
          })}
        </>
      }
    >
      {params.error === "google" && <GoogleReturnError />}
      {params.email === "confirmed" && (
        <p role="status" className="mb-4 rounded-xl bg-success-soft p-4 text-body text-foreground">
          {t("Your email is confirmed. Sign in with the password you chose.")}
        </p>
      )}
      {params.email === "expired" && (
        <p role="status" className="mb-4 rounded-xl bg-fill p-4 text-body text-foreground">
          {t("That link was already used or is too old. Try to sign in: if your email still needs to be confirmed, you can get a new link here.")}
        </p>
      )}
      {google && <GoogleButton next={next} />}
      <SignInForm next={next} />
    </AuthShell>
  );
}
