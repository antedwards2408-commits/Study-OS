import type { Metadata } from "next";
import { SignUp } from "@/components/auth/sign-up-form";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = {
  title: "Sign up - StudyOS",
  description: "Create a free StudyOS account and start preparing for the NCLEX-RN.",
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return <SignUp next={safeNext((await searchParams).next)} />;
}
