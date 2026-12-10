import { NextResponse } from "next/server";
import { destroyCurrentSession } from "@/server/auth/session";
import { assertSameOrigin, handleError } from "@/server/auth/http";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    await destroyCurrentSession();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return handleError(e);
  }
}
