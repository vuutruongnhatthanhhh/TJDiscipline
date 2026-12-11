export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, readBody, withUser } from "@/lib/api";
import { respondToFundInvite } from "@/lib/data/finance/funds";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { accept } = await readBody(req);
    if (typeof accept !== "boolean") return badRequest("Dữ liệu không hợp lệ");
    return respondToFundInvite(id, user.id, accept);
  });
}
