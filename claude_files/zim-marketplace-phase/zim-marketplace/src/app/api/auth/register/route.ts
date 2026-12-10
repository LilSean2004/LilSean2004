import { NextResponse } from "next/server";
import { registerSchema } from "@/lib/validation";
import { registerCustomer } from "@/server/services/auth";
import { assertSameOrigin, clientIp, handleError } from "@/server/auth/http";
import { rateLimit } from "@/server/auth/rate-limit";
import { AuthError } from "@/server/auth/rbac";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = clientIp(req);
    if (!rateLimit(`register:${ip}`, 5, 60 * 60_000)) throw new AuthError(403, "Too many attempts. Try again later.");
    const input = registerSchema.parse(await req.json());
    const user = await registerCustomer(input, { ip, userAgent: req.headers.get("user-agent") ?? undefined });
    return NextResponse.json({ id: user.id }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
