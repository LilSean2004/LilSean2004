import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const db = new PrismaClient();

const PERMISSIONS: Record<string, string> = {
  "admin.access": "Open the admin dashboard",
  "users.read": "View users",
  "users.suspend": "Suspend or reactivate users",
  "sellers.approve": "Approve or reject seller verification",
  "products.moderate": "Moderate product listings",
  "orders.read_all": "View all orders",
  "orders.refund": "Approve refunds",
  "audit.read": "View the audit log",
  // SuperAdmin-only:
  "roles.grant": "Grant or revoke roles",
  "commissions.manage": "Change commission rules",
  "refunds.override": "Override refund limits",
};

const SUPER_ONLY = new Set(["roles.grant", "commissions.manage", "refunds.override"]);

const ROLES: Record<string, { description: string; permissions: string[] }> = {
  CUSTOMER: { description: "Default buyer", permissions: [] },
  BUSINESS_BUYER: { description: "Wholesale/B2B buyer", permissions: [] },
  SELLER: { description: "Approved marketplace seller", permissions: [] },
  // Regular admin is scoped by default: no role grants, commissions, or overrides.
  ADMIN: {
    description: "Marketplace operations",
    permissions: Object.keys(PERMISSIONS).filter((k) => !SUPER_ONLY.has(k)),
  },
  // No hidden bypass: SUPER_ADMIN simply holds every permission.
  SUPER_ADMIN: { description: "Full access", permissions: Object.keys(PERMISSIONS) },
};

async function main() {
  for (const [key, description] of Object.entries(PERMISSIONS)) {
    await db.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
  }
  for (const [name, def] of Object.entries(ROLES)) {
    const role = await db.role.upsert({
      where: { name },
      update: { description: def.description },
      create: { name, description: def.description },
    });
    // Reset the role's permissions to exactly the declared set.
    await db.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const key of def.permissions) {
      const perm = await db.permission.findUniqueOrThrow({ where: { key } });
      await db.rolePermission.create({ data: { roleId: role.id, permissionId: perm.id } });
    }
  }

  await db.country.upsert({
    where: { code: "ZW" },
    update: {},
    create: { code: "ZW", name: "Zimbabwe", currency: "USD" },
  });

  const email = process.env.SEED_SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;
  if (email && password) {
    if (password.length < 12) throw new Error("SEED_SUPERADMIN_PASSWORD must be at least 12 characters");
    const passwordHash = await hash(password, { algorithm: 2 /* Argon2id */, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const user = await db.user.upsert({
      where: { email },
      update: {},
      create: { email, fullName: "Super Admin", passwordHash },
    });
    const role = await db.role.findUniqueOrThrow({ where: { name: "SUPER_ADMIN" } });
    await db.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: { userId: user.id, roleId: role.id },
    });
    console.log(`Seeded SuperAdmin: ${email}`);
  } else {
    console.log("No SEED_SUPERADMIN_* set: skipped creating a SuperAdmin.");
  }
  console.log("Seed complete.");
}

main().finally(() => db.$disconnect());
