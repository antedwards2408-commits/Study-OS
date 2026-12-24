import type { Metadata } from "next";
import { EnglishPracticePage } from "@/components/english/practice-page";
import { WRITING } from "@/lib/exam/english-test";

export const metadata: Metadata = { title: "Writing practice - StudyOS" };

export default function WritingPracticePage() {
  return (
    <EnglishPracticePage
      kind="writing"
      title="Writing practice"
      intro="Listen to each sentence, then write it. On the real test the officer reads it to you."
      sentences={WRITING}
    />
  );
}
