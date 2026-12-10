import { createHash, randomBytes } from "node:crypto";

/** 256-bit random token, URL-safe. This is what goes in the cookie. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only this hash is stored in the DB. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
