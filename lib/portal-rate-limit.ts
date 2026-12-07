import { NextResponse } from "next/server";

export interface PortalRateLimitConfig {
  namespace: string;
  limit: number;
  windowMs: number;
}

export interface PortalRateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number;
  headers: Record<string, string>;
}

interface CounterBucket {
  count: number;
  resetAt: number;
}

const MAX_STORE_KEYS = 5000;
const memoryStore = new Map<string, CounterBucket>();

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) return cfIp.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp && realIp.trim()) return realIp.trim();

  return "unknown";
}

/**
 * Bounded per-IP fixed-window rate limiter designed for Cloudflare Workers and Node runtimes.
 * O(1) average lookup/update with deterministic cap at MAX_STORE_KEYS to prevent memory growth.
 */
export function checkPortalRateLimit(
  request: Request,
  config: PortalRateLimitConfig,
): PortalRateLimitResult {
  const ip = extractClientIp(request);
  const key = `${config.namespace}:${ip}`;
  const now = Date.now();

  let bucket = memoryStore.get(key);
  if (!bucket || now >= bucket.resetAt) {
    if (memoryStore.size >= MAX_STORE_KEYS) {
      for (const [existingKey, existingBucket] of memoryStore.entries()) {
        if (now >= existingBucket.resetAt || memoryStore.size >= MAX_STORE_KEYS) {
          memoryStore.delete(existingKey);
          if (memoryStore.size < MAX_STORE_KEYS) break;
        }
      }
    }
    bucket = { count: 0, resetAt: now + config.windowMs };
  }

  bucket.count += 1;
  memoryStore.set(key, bucket);

  const remaining = Math.max(0, config.limit - bucket.count);
  const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  const allowed = bucket.count <= config.limit;

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(config.limit),
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1000)),
  };
  if (!allowed) {
    headers["Retry-After"] = String(retryAfterSec);
  }

  return {
    allowed,
    limit: config.limit,
    remaining,
    retryAfterSec,
    headers,
  };
}

export function portalRateLimitedResponse(result: PortalRateLimitResult): NextResponse {
  return NextResponse.json(
    {
      error: "Too many requests. Please wait a moment before trying again.",
      code: "RATE_LIMITED",
      retryAfter: result.retryAfterSec,
    },
    {
      status: 429,
      headers: {
        ...result.headers,
        "Cache-Control": "no-store",
      },
    },
  );
}

export function resetPortalRateLimiter(): void {
  memoryStore.clear();
}
