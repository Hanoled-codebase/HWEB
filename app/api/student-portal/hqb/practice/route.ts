import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildSignedPracticeSession,
  fetchHqbQuestionSet,
} from "@/lib/hqb-server";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
} from "@/lib/portal-rate-limit";

const PracticeRequestSchema = z
  .object({
    board: z.enum(["WAEC", "NECO", "JAMB"]),
    subject: z.enum([
      "Mathematics",
      "Physics",
      "Chemistry",
      "Biology",
      "English",
    ]),
    count: z.number().int().min(1).max(10).optional().default(4),
  })
  .strict();

export async function POST(request: Request) {
  const rl = checkPortalRateLimit(request, {
    namespace: "hqb-practice",
    limit: 30,
    windowMs: 60_000,
  });
  if (!rl.allowed) return portalRateLimitedResponse(rl);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON_BODY" },
      { status: 400 }
    );
  }

  const parsed = PracticeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_REQUEST" },
      { status: 400 }
    );
  }

  const { board, subject, count } = parsed.data;
  const { source, records } = await fetchHqbQuestionSet({
    board,
    subject,
    count,
  });

  const { sessionToken, questions } = buildSignedPracticeSession(records);

  return NextResponse.json(
    {
      source,
      sessionToken,
      questions,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store", ...rl.headers },
    }
  );
}
