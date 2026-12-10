import { cookies } from "next/headers";
import { db } from "@/server/db";
import { env } from "@/lib/env";
import { generateSessionToken, hashSessionToken } from "./tokens";
import { AuthError, type PermissionSet } from "./rbac";

export const SESSION_COOKIE = "zm_session";
const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export type CurrentUser = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: ReadonlySet<string>;
  permissions: PermissionSet;
};

export async function createSession(userId: string, meta: { ip?: string; userAgent?: string }) {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + env().SESSION_TTL_DAYS * 86_400_000);
  await db.session.create({
    data: { userId, tokenHash: hashSessionToken(token), expiresAt, ip: meta.ip, userAgent: meta.userAgent?.slice(0, 255) },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env().NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Call after password change or role grant: forces re-login everywhere. */
export async function destroyAllSessions(userId: string) {
  await db.session.deleteMany({ where: { userId } });
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: {
      user: {
        include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
      },
    },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const u = session.user;
  if (!u.isActive || u.deletedAt) return null;

  if (Date.now() - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
    await db.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } });
  }

  const roles = new Set(u.roles.map((r) => r.role.name));
  const permissions = new Set(u.roles.flatMap((r) => r.role.permissions.map((p) => p.permission.key)));
  return { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, roles, permissions };
}

/** For route handlers / services: throws AuthError (401/403). */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401, "Sign in required");
  return user;
}

export async function requirePermission(key: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.permissions.has(key)) throw new AuthError(403, "Not allowed");
  return user;
}

export async function requireRole(name: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.roles.has(name)) throw new AuthError(403, "Not allowed");
  return user;
}
