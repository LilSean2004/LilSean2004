// Pure permission logic, no DB access, so it is unit-testable.
// SUPER_ADMIN has no hidden bypass: it simply holds every permission via the seed.

export type PermissionSet = ReadonlySet<string>;

export function can(perms: PermissionSet, key: string): boolean {
  return perms.has(key);
}

export function canAny(perms: PermissionSet, keys: string[]): boolean {
  return keys.some((k) => perms.has(k));
}

export class AuthError extends Error {
  constructor(public status: 401 | 403 | 409, message: string) {
    super(message);
  }
}
