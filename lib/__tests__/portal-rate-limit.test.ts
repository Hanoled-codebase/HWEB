import { beforeEach, describe, expect, it } from "vitest";
import {
  checkPortalRateLimit,
  portalRateLimitedResponse,
  resetPortalRateLimiter,
} from "../portal-rate-limit";

beforeEach(() => {
  resetPortalRateLimiter();
});

describe("portal-rate-limit", () => {
  it("enforces per-IP ceiling and returns 429 with Retry-After once exceeded", async () => {
    const reqA = new Request("https://hanoled.com/api/student-portal/cbt/start", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.10" },
    });
    const reqB = new Request("https://hanoled.com/api/student-portal/cbt/start", {
      method: "POST",
      headers: { "cf-connecting-ip": "203.0.113.11" },
    });

    const config = { namespace: "test-cbt", limit: 3, windowMs: 60_000 };

    expect(checkPortalRateLimit(reqA, config).allowed).toBe(true);
    expect(checkPortalRateLimit(reqA, config).allowed).toBe(true);
    const third = checkPortalRateLimit(reqA, config);
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const fourth = checkPortalRateLimit(reqA, config);
    expect(fourth.allowed).toBe(false);
    expect(Number(fourth.headers["Retry-After"])).toBeGreaterThanOrEqual(1);

    const res = portalRateLimitedResponse(fourth);
    expect(res.status).toBe(429);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("RATE_LIMITED");

    // Different IP remains unaffected
    expect(checkPortalRateLimit(reqB, config).allowed).toBe(true);
  });
});
