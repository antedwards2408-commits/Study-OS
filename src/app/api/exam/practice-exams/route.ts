import { NextResponse } from "next/server";
import { createPracticeExam, createPracticeExamSchema } from "@/lib/exam/practice-exams";
import { readBody, withAuth } from "@/lib/exam/session-service";

/** POST /api/exam/practice-exams — body { format, number } → 201 { sessionId } */
export async function POST(request: Request) {
  return withAuth(async (ctx) => {
    const body = await readBody(request, createPracticeExamSchema);
    return NextResponse.json(await createPracticeExam(ctx, body), { status: 201 });
  });
}
