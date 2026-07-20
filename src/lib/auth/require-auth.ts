import { NextResponse } from "next/server";
import { getCurrentUserId } from "./current-org";

/**
 * Standardizes the auth check for future API route handlers (middleware's matcher excludes
 * /api/* entirely, so route handlers must check for themselves). Not applied retroactively to
 * existing routes, which already self-protect via getCurrentUserId()/getCurrentOrgId().
 */
export async function requireAuth(): Promise<{ userId: string } | NextResponse> {
  try {
    return { userId: await getCurrentUserId() };
  } catch {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
}
