import { hash, verify } from "@node-rs/argon2";

// argon2id, OWASP-recommended floor (19 MiB, t=2, p=1).
// algorithm: 2 === Argon2id (the library exports a const enum, unusable under isolatedModules).
const OPTIONS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, OPTIONS);
}

export async function verifyPassword(hashed: string, plain: string): Promise<boolean> {
  try {
    return await verify(hashed, plain);
  } catch {
    return false;
  }
}

let dummy: Promise<string> | null = null;
/** Burn equivalent CPU when the account doesn't exist, so timing doesn't reveal it. */
export async function burnPasswordCheck(plain: string): Promise<void> {
  dummy ??= hashPassword("not-a-real-password");
  await verifyPassword(await dummy, plain);
}
