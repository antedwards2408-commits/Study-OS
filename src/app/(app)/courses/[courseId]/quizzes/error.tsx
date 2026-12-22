"use client";

import { LoadError } from "@/components/ui/load-error";

export default function QuizzesError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <LoadError title="We couldn't load your quizzes" retry={retry} />;
}
