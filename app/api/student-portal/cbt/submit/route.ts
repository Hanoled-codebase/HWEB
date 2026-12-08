import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getHsmsBaseUrl } from "@/lib/api-endpoints";

const requestSchema = z.object({
  slug: z.string().trim().min(1).max(100),
  challengeId: z.string().trim().min(1).max(80),
  sessionToken: z.string().min(16).max(4096),
  answers: z.array(z.object({
    questionId: z.string().min(1).max(128),
    selectedIndex: z.number().int().min(0).max(7),
  }).strict()).max(30),
}).strict();

export async function POST(request: Request) {
  const session = (await cookies()).get("hcore_session")?.value;
  if (!session) return NextResponse.json({ error: "Sign in to play a ranked challenge." }, { status: 401 });
  const input = requestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Invalid challenge request." }, { status: 400 });

  const { slug, challengeId, sessionToken, answers } = input.data;
  const path = `/student/${encodeURIComponent(slug)}/portal/challenges/${encodeURIComponent(challengeId)}/attempt`;
  try {
    const upstream = await fetch(getHsmsBaseUrl() + path, {
      method: "POST",
      headers: { Authorization: `Bearer ${session}`, "Content-Type": "application/json" },
      body: JSON.stringify({ sessionToken, answers }),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
    });
    return NextResponse.json(await upstream.json(), {
      status: upstream.status,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return NextResponse.json({ error: "The challenge service is temporarily unavailable." }, { status: 503 });
  }
}
