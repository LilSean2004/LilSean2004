import { describe, it, expect } from "vitest";
import { registerSchema, loginSchema, parseIdentifier } from "@/lib/validation";

describe("registerSchema", () => {
  const ok = { fullName: "Tendai Moyo", email: "Tendai@Example.com", password: "a-long-password" };
  it("normalises email and accepts valid input", () => {
    expect(registerSchema.parse(ok).email).toBe("tendai@example.com");
  });
  it("requires email or phone", () => {
    expect(registerSchema.safeParse({ fullName: "Tendai Moyo", password: "a-long-password" }).success).toBe(false);
  });
  it("normalises a Zimbabwean phone number", () => {
    const r = registerSchema.parse({ fullName: "Tendai Moyo", phone: "+263 77 123 4567", password: "a-long-password" });
    expect(r.phone).toBe("+263771234567");
  });
  it("rejects short passwords and bad phones", () => {
    expect(registerSchema.safeParse({ ...ok, password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, phone: "abc" }).success).toBe(false);
  });
  it("rejects unknown fields (no mass-assignment of roles)", () => {
    expect(registerSchema.safeParse({ ...ok, roles: ["SUPER_ADMIN"] }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, isActive: true }).success).toBe(false);
  });
});

describe("loginSchema / parseIdentifier", () => {
  it("is strict", () => {
    expect(loginSchema.safeParse({ identifier: "a@b.co", password: "x", extra: 1 }).success).toBe(false);
  });
  it("routes email vs phone", () => {
    expect(parseIdentifier(" A@B.CO ")).toEqual({ email: "a@b.co" });
    expect(parseIdentifier("+263 77 123 4567")).toEqual({ phone: "+263771234567" });
  });
});
