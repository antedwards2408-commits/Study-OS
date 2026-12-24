import type { Metadata } from "next";
import { AuthLink, AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { GoogleButton, GoogleReturnError } from "@/components/auth/google-button";
import { safeNext } from "@/lib/safe-next";
import { isGoogleEnabled } from "@/lib/supabase/auth-settings";

export const metadata: Metadata = {
  title: "Sign in - StudyOS",
  description: "Sign in to StudyOS to continue preparing for the civics test.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const [params, google] = await Promise.all([searchParams, isGoogleEnabled()]);
  const next = safeNext(params.next);
  return (
    <AuthShell
      title="Sign in"
      description="Your plan and progress are saved in your account."
      footer={
        <>
          New here? <AuthLink href={`/sign-up?next=${encodeURIComponent(next)}`}>Create an account</AuthLink>
        </>
      }
    >
      {params.error === "google" && <GoogleReturnError />}
      {google && <GoogleButton next={next} />}
      <SignInForm next={next} />
    </AuthShell>
  );
}
