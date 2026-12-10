import { NextResponse } from "next/server";
import { requireUser } from "@/server/auth/session";
import { handleError } from "@/server/auth/http";

export async function GET() {
  try {
    const u = await requireUser();
    return NextResponse.json({
      id: u.id, fullName: u.fullName, email: u.email, phone: u.phone,
      roles: [...u.roles], permissions: [...u.permissions],
    });
  } catch (e) {
    return handleError(e);
  }
}
