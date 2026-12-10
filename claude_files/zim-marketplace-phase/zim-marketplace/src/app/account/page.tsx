import { pageRequire } from "@/lib/guards";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await pageRequire();
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-semibold">Hello, {user.fullName}</h1>
      <p className="text-sm text-ink/70">Roles: {[...user.roles].join(", ")}</p>
    </section>
  );
}
