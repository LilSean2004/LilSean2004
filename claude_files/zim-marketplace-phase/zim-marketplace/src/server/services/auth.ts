import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { hashPassword, verifyPassword, burnPasswordCheck } from "@/server/auth/password";
import { createSession } from "@/server/auth/session";
import { AuthError } from "@/server/auth/rbac";
import { parseIdentifier, type LoginInput, type RegisterInput } from "@/lib/validation";

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const GENERIC_LOGIN_ERROR = "Incorrect email/phone or password";

type Meta = { ip?: string; userAgent?: string };

export async function registerCustomer(input: RegisterInput, meta: Meta) {
  const role = await db.role.findUnique({ where: { name: "CUSTOMER" } });
  if (!role) throw new Error("CUSTOMER role missing: run `npm run db:seed`");

  const passwordHash = await hashPassword(input.password);
  try {
    const user = await db.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        passwordHash,
        roles: { create: { roleId: role.id } },
      },
      select: { id: true },
    });
    await createSession(user.id, meta);
    return { id: user.id };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      // Trade-off: this reveals that the email/phone is taken. Acceptable for MVP;
      // revisit with verify-first registration when email/SMS delivery exists.
      throw new AuthError(409, "An account with those details already exists");
    }
    throw e;
  }
}

export async function loginUser(input: LoginInput, meta: Meta) {
  const where = parseIdentifier(input.identifier);
  const user = await db.user.findFirst({
    where: { ...where, deletedAt: null },
    select: { id: true, passwordHash: true, isActive: true, failedLoginCount: true, lockedUntil: true },
  });

  if (!user) {
    await burnPasswordCheck(input.password);
    throw new AuthError(401, GENERIC_LOGIN_ERROR);
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AuthError(403, "Too many attempts. Try again in a few minutes.");
  }

  const ok = await verifyPassword(user.passwordHash, input.password);
  if (!ok || !user.isActive) {
    const failed = user.failedLoginCount + 1;
    await db.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: failed,
        lockedUntil: failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      },
    });
    throw new AuthError(401, GENERIC_LOGIN_ERROR);
  }

  await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  await createSession(user.id, meta);
  return { id: user.id };
}
