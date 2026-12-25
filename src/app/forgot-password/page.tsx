import { ForgotPassword } from "@/components/auth/forgot-password";
import { pageMeta } from "@/lib/i18n/server";

export const generateMetadata = pageMeta(
  "Reset your password",
  "Get a link to choose a new PassN400 password.",
);

export default function ForgotPasswordPage() {
  return <ForgotPassword />;
}
