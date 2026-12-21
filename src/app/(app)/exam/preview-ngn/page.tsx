import { notFound } from "next/navigation";
import { PreviewNgnClient } from "./preview-client";

// Dev-only preview of the NGN item components. 404s in production builds.
export default function PreviewNgnPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <PreviewNgnClient />;
}
