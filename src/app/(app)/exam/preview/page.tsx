import { notFound } from "next/navigation";
import { ExamItemPreviewClient } from "./preview-client";

// Dev-only visual QA for the exam item player. Not served in production builds.
export default function ExamItemPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ExamItemPreviewClient />;
}
