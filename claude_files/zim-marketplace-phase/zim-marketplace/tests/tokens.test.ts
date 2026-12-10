import { describe, it, expect } from "vitest";
import { generateSessionToken, hashSessionToken } from "@/server/auth/tokens";

describe("session tokens", () => {
  it("are high-entropy and unique", () => {
    const a = generateSessionToken();
    expect(a.length).toBeGreaterThanOrEqual(43); // 32 bytes base64url
    expect(a).not.toBe(generateSessionToken());
  });
  it("hash deterministically and never equal the raw token", () => {
    const t = generateSessionToken();
    expect(hashSessionToken(t)).toBe(hashSessionToken(t));
    expect(hashSessionToken(t)).not.toBe(t);
    expect(hashSessionToken(t)).toMatch(/^[0-9a-f]{64}$/);
  });
});
