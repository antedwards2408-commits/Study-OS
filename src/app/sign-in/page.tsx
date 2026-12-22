import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { safeNext } from "@/lib/safe-next";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = {
  title: "Sign in - StudyOS",
  description: "Sign in to your StudyOS account to continue your study loop.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const next = safeNext((await searchParams).next);
  return render(next);
}

function render(next: string) {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to pick up right where you left off."
      footer={
        <>
          New to StudyOS?{" "}
          <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="font-medium text-brand-text hover:text-brand-light">
            Create an account
          </Link>
        </>
      }
    >
      <SignInForm next={next} />
    </AuthShell>
  );
}
