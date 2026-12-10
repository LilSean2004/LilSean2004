import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "./rbac";
import { env } from "@/lib/env";

/** CSRF defence in depth on top of SameSite=Lax: Origin must match APP_URL. */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin !== new URL(env().APP_URL).origin) {
    throw new AuthError(403, "Bad origin");
  }
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** Safe error mapping: nothing internal reaches the client (SECURITY.md). */
export function handleError(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  if (e instanceof ZodError) {
    return NextResponse.json({ error: "Invalid input", fields: e.flatten().fieldErrors }, { status: 400 });
  }
  if (e instanceof SyntaxError) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  console.error(JSON.stringify({ level: "error", msg: "unhandled", err: e instanceof Error ? e.message : String(e) }));
  return NextResponse.json({ error: "Something went wrong, please try again" }, { status: 500 });
}
