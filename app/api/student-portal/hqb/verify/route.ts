import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySessionToken } from "@/lib/hqb-server";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
} from "@/lib/portal-rate-limit";

const VerifyAnswerSchema = z
  .object({
    sessionToken: z.string().min(16).max(16384),
    questionId: z.string().min(1).max(128),
    selectedIndex: z.number().int().min(0).max(4),
  })
  .strict();

export async function POST(request: Request) {
  const rl = checkPortalRateLimit(request, {
    namespace: "hqb-verify",
    limit: 60,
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

  const parsed = VerifyAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "INVALID_REQUEST" },
      { status: 400 }
    );
  }

  const { sessionToken, questionId, selectedIndex } = parsed.data;
  const session = verifySessionToken(sessionToken);

  if (!session || session.mode !== "practice") {
    return NextResponse.json(
      { error: "INVALID_SESSION_TOKEN" },
      { status: 403 }
    );
  }

  if (Date.now() > session.expiresAt) {
    return NextResponse.json(
      { error: "PRACTICE_SESSION_EXPIRED" },
      { status: 403 }
    );
  }

  const answerMap = new Map(session.answers.map((a) => [a.id, a]));
  const answer = answerMap.get(questionId);
  if (!answer) {
    return NextResponse.json(
      { error: "QUESTION_NOT_IN_SESSION" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      questionId,
      correct: selectedIndex === answer.correctIndex,
      correctIndex: answer.correctIndex,
      explanation: answer.explanation,
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store", ...rl.headers },
    }
  );
}
