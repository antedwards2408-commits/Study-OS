import type { Metadata } from "next";
import { ForgotPassword } from "@/components/auth/forgot-password";

export const metadata: Metadata = {
  title: "Reset your password - StudyOS",
  description: "Get a link to choose a new StudyOS password.",
};

export default function ForgotPasswordPage() {
  return <ForgotPassword />;
}
