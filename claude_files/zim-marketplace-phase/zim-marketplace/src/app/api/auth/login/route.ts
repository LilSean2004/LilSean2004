import { NextResponse } from "next/server";
import { loginSchema } from "@/lib/validation";
import { loginUser } from "@/server/services/auth";
import { assertSameOrigin, clientIp, handleError } from "@/server/auth/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { AuthError } from "@/server/auth/rbac";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = clientIp(req);
    const input = loginSchema.parse(await req.json());
    const ok =
      rateLimit(`login:ip:${ip}`, 20, 15 * 60_000) &&
      rateLimit(`login:id:${input.identifier.toLowerCase()}`, 10, 15 * 60_000);
    if (!ok) throw new AuthError(403, "Too many attempts. Try again in a few minutes.");
    const user = await loginUser(input, { ip, userAgent: req.headers.get("user-agent") ?? undefined });
    return NextResponse.json({ id: user.id });
  } catch (e) {
    return handleError(e);
  }
}
