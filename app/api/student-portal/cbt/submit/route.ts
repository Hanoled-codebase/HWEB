import { NextResponse } from "next/server";
import { z } from "zod";
import { markCbtSessionConsumed, verifySessionToken } from "@/lib/hqb-server";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
} from "@/lib/portal-rate-limit";
import type { CbtAttemptResult } from "@/types/student-portal";

const SubmitCbtSchema = z
  .object({
    sessionToken: z.string().min(16).max(16384),
    answers: z
      .array(
        z
          .object({
            questionId: z.string().min(1).max(128),
            selectedIndex: z.number().int().min(0).max(4),
          })
          .strict()
      )
      .max(20),
  })
  .strict();

export async function POST(request: Request) {
  const rl = checkPortalRateLimit(request, {
    namespace: "cbt-submit",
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

  const parsed = SubmitCbtSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  const { sessionToken, answers } = parsed.data;
  const session = verifySessionToken(sessionToken);

  if (!session || session.mode !== "cbt" || !session.challengeId) {
    return NextResponse.json(
      { error: "INVALID_CBT_SESSION" },
      { status: 403 }
    );
  }

  const serverNow = Date.now();
  if (serverNow > session.expiresAt) {
    return NextResponse.json(
      { error: "EXAM_WINDOW_EXPIRED" },
      { status: 403 }
    );
  }

  // Prevent double submission / replay of the same signed CBT attempt token
  if (!markCbtSessionConsumed(session.jti, session.expiresAt)) {
    return NextResponse.json(
      { error: "ATTEMPT_ALREADY_FINALIZED" },
      { status: 409 }
    );
  }

  const durationSeconds = session.durationSeconds ?? 45;
  const elapsedRaw = Math.max(1, Math.round((serverNow - session.startedAt) / 1000));
  const timedOut = elapsedRaw >= durationSeconds;
  const elapsedSeconds = Math.min(durationSeconds, elapsedRaw);
  const remainingSeconds = Math.max(0, durationSeconds - elapsedSeconds);

  // Deduplicate student answers by questionId in O(N) via Map
  const answerKeyMap = new Map(session.answers.map((a) => [a.id, a.correctIndex]));
  const submittedMap = new Map<string, number>();
  for (let i = 0; i < answers.length; i++) {
    const ans = answers[i];
    if (!submittedMap.has(ans.questionId)) {
      submittedMap.set(ans.questionId, ans.selectedIndex);
    }
  }

  let correctCount = 0;
  for (const [qId, selected] of submittedMap.entries()) {
    const expected = answerKeyMap.get(qId);
    if (expected !== undefined && selected === expected) {
      correctCount += 1;
    }
  }

  const totalQuestions = Math.max(1, session.answers.length);
  const accuracy = Math.round((correctCount / totalQuestions) * 100);
  const speedBonus = correctCount > 0 ? Math.min(160, remainingSeconds * 4) : 0;
  const totalPts = correctCount * 170 + speedBonus;
  const avgSpeed = `${(elapsedSeconds / totalQuestions).toFixed(1)}s`;

  const result: CbtAttemptResult = {
    challengeId: session.challengeId,
    correctCount,
    totalQuestions,
    accuracy,
    speedBonus,
    totalPts,
    avgSpeed,
    elapsedSeconds,
    timedOut,
    submittedAt: new Date(serverNow).toISOString(),
  };

  return NextResponse.json(result, {
    status: 200,
    headers: { "Cache-Control": "no-store", ...rl.headers },
  });
}
