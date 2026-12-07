import { NextResponse } from "next/server";
import { z } from "zod";
import { buildSignedCbtSession, fetchHqbQuestionSet } from "@/lib/hqb-server";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
} from "@/lib/portal-rate-limit";

const StartCbtSchema = z
  .object({
    challengeId: z.string().min(2).max(80),
    subject: z.enum([
      "Mathematics",
      "Physics",
      "Chemistry",
      "Biology",
      "English",
      "Humanities",
    ]),
  })
  .strict();

export async function POST(request: Request) {
  const rl = checkPortalRateLimit(request, {
    namespace: "cbt-start",
    limit: 15,
    windowMs: 60_000,
  });
  if (!rl.allowed) return portalRateLimitedResponse(rl);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON_BODY" }, { status: 400 });
  }

  const parsed = StartCbtSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  const { challengeId, subject } = parsed.data;
  const { source, records } = await fetchHqbQuestionSet({
    subject,
    count: 5,
  });

  const session = buildSignedCbtSession(challengeId, records, 45);

  return NextResponse.json(
    {
      source,
      challengeId,
      sessionToken: session.sessionToken,
      serverStartedAt: session.serverStartedAt,
      durationSeconds: session.durationSeconds,
      questions: session.questions,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store", ...rl.headers },
    }
  );
}
