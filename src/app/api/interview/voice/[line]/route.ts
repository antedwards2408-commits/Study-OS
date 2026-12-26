import { ApiError, withAuth } from "@/lib/exam/session-service";
import { knownLine } from "@/lib/interview/voice";

export const maxDuration = 30;

/**
 * GET /api/interview/voice/{line}: a line of the script or a civics question, as a recording. It is
 * the same for everybody and has nothing personal in it, so Vercel keeps it: Groq is paid once.
 * After that anybody signed in could fetch it by its address: it only holds public USCIS texts.
 */
export async function GET(request: Request, { params }: { params: Promise<{ line: string }> }) {
  const { line } = await params;
  const response = await withAuth(async (ctx) => {
    // Every other address would be made and paid for again.
    if (new URL(request.url).search) throw new ApiError(400, "Invalid request");
    return knownLine(ctx, line);
  });
  if (response.ok) response.headers.set("Cache-Control", "public, max-age=86400, s-maxage=2592000");
  return response;
}
