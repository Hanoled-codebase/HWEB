import { NextResponse } from "next/server";
import { fetchHqbSubjects } from "@/lib/hqb-server";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
} from "@/lib/portal-rate-limit";

const ALLOWED_BOARDS = new Set(["WAEC", "NECO", "JAMB", "MIXED"]);

export async function GET(request: Request) {
  const rl = checkPortalRateLimit(request, {
    namespace: "hqb-subjects",
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) return portalRateLimitedResponse(rl);

  const { searchParams } = new URL(request.url);
  const rawBoard = (searchParams.get("board") || "").trim().toUpperCase();
  const board = ALLOWED_BOARDS.has(rawBoard) ? rawBoard : undefined;

  const { source, subjects } = await fetchHqbSubjects(board);

  return NextResponse.json(
    {
      source,
      board: board ?? "ALL",
      subjects,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=86400",
        ...rl.headers,
      },
    },
  );
}
