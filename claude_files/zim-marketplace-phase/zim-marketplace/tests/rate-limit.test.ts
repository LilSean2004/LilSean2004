import { describe, it, expect, beforeEach } from "vitest";
import { rateLimit, _resetRateLimits } from "@/server/auth/rate-limit";

describe("rateLimit", () => {
  beforeEach(_resetRateLimits);
  it("allows up to the limit then blocks", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000)).toBe(true);
    expect(rateLimit("k", 3, 1000)).toBe(false);
  });
  it("keys are independent", () => {
    rateLimit("a", 1, 1000);
    expect(rateLimit("b", 1, 1000)).toBe(true);
  });
});
