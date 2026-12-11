export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { withUser } from "@/lib/api";
import { listInvitablePlayers } from "@/lib/data/membership";

export async function GET() {
  return withUser(async (user) => NextResponse.json({ players: await listInvitablePlayers(user.id) }));
}
