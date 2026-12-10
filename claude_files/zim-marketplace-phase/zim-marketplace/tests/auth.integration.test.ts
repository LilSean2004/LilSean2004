// Runs only when TEST_DATABASE_URL points at a DISPOSABLE database that has been
// migrated and seeded (never point this at production or your real Supabase project):
//   DATABASE_URL=$TEST_DATABASE_URL npx prisma migrate deploy && npm run db:seed
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
}));

const enabled = !!process.env.TEST_DATABASE_URL;
if (enabled) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!enabled)("auth + RBAC against a real database", () => {
  let svc: typeof import("@/server/services/auth");
  let sess: typeof import("@/server/auth/session");
  let db: typeof import("@/server/db").db;
  const email = `t${Date.now()}@example.com`;
  const pw = "a-long-test-password";

  beforeAll(async () => {
    svc = await import("@/server/services/auth");
    sess = await import("@/server/auth/session");
    db = (await import("@/server/db")).db;
  });
  afterAll(async () => {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  });

  it("registers, is signed in as CUSTOMER, and has no admin access", async () => {
    await svc.registerCustomer({ fullName: "Test User", email, password: pw }, {});
    const me = await sess.getCurrentUser();
    expect(me?.email).toBe(email);
    expect(me?.roles.has("CUSTOMER")).toBe(true);
    await expect(sess.requirePermission("admin.access")).rejects.toMatchObject({ status: 403 });
  });

  it("logout invalidates the session server-side", async () => {
    const token = jar.get(sess.SESSION_COOKIE)!;
    await sess.destroyCurrentSession();
    expect(await sess.getCurrentUser()).toBeNull();
    jar.set(sess.SESSION_COOKIE, token); // replaying the old cookie must fail
    expect(await sess.getCurrentUser()).toBeNull();
    jar.delete(sess.SESSION_COOKIE);
  });

  it("rejects duplicates and wrong passwords with safe errors", async () => {
    await expect(svc.registerCustomer({ fullName: "Dup", email, password: pw }, {})).rejects.toMatchObject({ status: 409 });
    await expect(svc.loginUser({ identifier: email, password: "nope-nope-nope" }, {})).rejects.toMatchObject({ status: 401 });
    await expect(svc.loginUser({ identifier: "nobody@example.com", password: "x" }, {})).rejects.toMatchObject({ status: 401 });
  });

  it("locks the account after repeated failures, even with the right password", async () => {
    for (let i = 0; i < 5; i++) await svc.loginUser({ identifier: email, password: "bad-bad-bad" }, {}).catch(() => {});
    await expect(svc.loginUser({ identifier: email, password: pw }, {})).rejects.toMatchObject({ status: 403 });
  });

  it("ADMIN is scoped; SUPER_ADMIN holds the extra permissions", async () => {
    const perms = async (name: string) =>
      new Set((await db.rolePermission.findMany({ where: { role: { name } }, include: { permission: true } })).map((r) => r.permission.key));
    const admin = await perms("ADMIN");
    const sup = await perms("SUPER_ADMIN");
    expect(admin.has("admin.access")).toBe(true);
    expect(admin.has("roles.grant")).toBe(false);
    expect(sup.has("roles.grant")).toBe(true);
  });
});
