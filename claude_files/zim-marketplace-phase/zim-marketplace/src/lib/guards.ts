import { redirect } from "next/navigation";
import { getCurrentUser, type CurrentUser } from "@/server/auth/session";

/** For server components/pages: redirects instead of throwing. */
export async function pageRequire(opts: { role?: string; permission?: string } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (opts.role && !user.roles.has(opts.role)) redirect("/?denied=1");
  if (opts.permission && !user.permissions.has(opts.permission)) redirect("/?denied=1");
  return user;
}
