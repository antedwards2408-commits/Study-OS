import type { Metadata } from "next";
import { EnglishPracticePage } from "@/components/english/practice-page";
import { READING } from "@/lib/exam/english-test";

export const metadata: Metadata = { title: "Reading practice - StudyOS" };

export default function ReadingPracticePage() {
  return (
    <EnglishPracticePage
      kind="reading"
      title="Reading practice"
      intro="Read each question out loud. You don't have to answer it. An accent is fine, and so is skipping a small word."
      sentences={READING}
    />
  );
}
