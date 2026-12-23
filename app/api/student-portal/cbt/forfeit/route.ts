import { NextResponse } from "next/server";
import { z } from "zod";
import { markCbtSessionConsumed, verifySessionToken } from "@/lib/hqb-server";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
} from "@/lib/portal-rate-limit";
import type { CbtAttemptResult } from "@/types/student-portal";

const ForfeitCbtSchema = z
  .object({
    sessionToken: z.string().min(16).max(16384),
  })
  .strict();

export async function POST(request: Request) {
  const rl = checkPortalRateLimit(request, {
    namespace: "cbt-forfeit",
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.allowed) return portalRateLimitedResponse(rl);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "INVALID_JSON_BODY" }, { status: 400 });
  }

  const parsed = ForfeitCbtSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  const session = verifySessionToken(parsed.data.sessionToken);
  if (!session || session.mode !== "cbt" || !session.challengeId) {
    return NextResponse.json(
      { error: "INVALID_CBT_SESSION" },
      { status: 403 }
    );
  }

  const serverNow = Date.now();
  // Consume the session jti so the student cannot replay or submit after forfeiting.
  markCbtSessionConsumed(session.jti, session.expiresAt);

  const durationSeconds = session.durationSeconds ?? 45;
  const elapsedSeconds = Math.min(
    durationSeconds,
    Math.max(1, Math.round((serverNow - session.startedAt) / 1000))
  );
  const totalQuestions = Math.max(1, session.answers.length);

  const result: CbtAttemptResult = {
    challengeId: session.challengeId,
    correctCount: 0,
    totalQuestions,
    accuracy: 0,
    speedBonus: 0,
    totalPts: 0,
    avgSpeed: "DQ",
    elapsedSeconds,
    timedOut: false,
    disqualified: true,
    submittedAt: new Date(serverNow).toISOString(),
  };

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store", ...rl.headers },
  });
}
