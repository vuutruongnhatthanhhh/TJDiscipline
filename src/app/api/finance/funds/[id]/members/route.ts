export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, parseIds, readBody, withUser } from "@/lib/api";
import { inviteToFund } from "@/lib/data/finance/funds";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const userIds = parseIds((await readBody(req)).userIds);
    if (userIds.length === 0) return badRequest("Vui lòng chọn người để mời");
    return inviteToFund(id, user.id, userIds);
  });
}
