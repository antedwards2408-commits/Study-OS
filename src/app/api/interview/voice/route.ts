import { readBody, withAuth } from "@/lib/exam/session-service";
import { writtenLine, writtenLineSchema } from "@/lib/interview/voice";

export const maxDuration = 30;

/** POST /api/interview/voice: a reply the AI officer just wrote, as a recording. Never cached. */
export async function POST(request: Request) {
  return withAuth(async (ctx) => writtenLine(ctx, await readBody(request, writtenLineSchema)));
}
