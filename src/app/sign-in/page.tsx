import type { Metadata } from "next";
import { AuthLink, AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Sign in - StudyOS",
  description: "Sign in to StudyOS to continue your NCLEX-RN preparation.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);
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
      <SignInForm next={next} />
    </AuthShell>
  );
}
