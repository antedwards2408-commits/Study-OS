import type { Metadata } from "next";
import { ResetPassword } from "@/components/auth/reset-password";
import { pageMeta } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { ...(await pageMeta("Choose a new password")()), robots: { index: false } };
}

export default function ResetPasswordPage() {
  return <ResetPassword />;
}
