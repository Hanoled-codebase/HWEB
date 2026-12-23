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
    subject: z.string().trim().min(2).max(60),
    count: z.number().int().min(1).max(30).optional().default(10),
    year: z.number().int().min(1980).max(new Date().getUTCFullYear()).optional(),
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

  const { board, subject, count, year } = parsed.data;
  const { source, records, yearNotAvailable, availableYears } =
    await fetchHqbQuestionSet({
      board,
      subject,
      year,
      count,
      excludeDiagrams: true,
    });

  if (yearNotAvailable || records.length === 0) {
    return NextResponse.json(
      {
        error: year
          ? `No ${board} ${subject} questions are available for ${year}.`
          : `No ${board} ${subject} questions are available right now.`,
        code: year ? "YEAR_NOT_AVAILABLE" : "NO_QUESTIONS_AVAILABLE",
        availableYears: availableYears ?? [],
      },
      {
        status: 404,
        headers: { "Cache-Control": "no-store", ...rl.headers },
      }
    );
  }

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
