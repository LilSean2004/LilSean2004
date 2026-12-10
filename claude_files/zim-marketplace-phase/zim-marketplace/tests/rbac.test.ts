import { describe, it, expect } from "vitest";
import { can, canAny, AuthError } from "@/server/auth/rbac";

describe("rbac", () => {
  const perms = new Set(["orders.read_all", "admin.access"]);
  it("can() is exact-match", () => {
    expect(can(perms, "admin.access")).toBe(true);
    expect(can(perms, "roles.grant")).toBe(false);
    expect(can(perms, "admin")).toBe(false);
  });
  it("canAny()", () => {
    expect(canAny(perms, ["roles.grant", "orders.read_all"])).toBe(true);
    expect(canAny(perms, ["roles.grant"])).toBe(false);
    expect(canAny(new Set(), ["x"])).toBe(false);
  });
  it("AuthError carries an HTTP status", () => {
    expect(new AuthError(403, "no").status).toBe(403);
  });
});
