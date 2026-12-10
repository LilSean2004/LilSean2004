import { pageRequire } from "@/lib/guards";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await pageRequire({ permission: "admin.access" });
  return <h1 className="text-2xl font-semibold">Admin dashboard</h1>;
}
