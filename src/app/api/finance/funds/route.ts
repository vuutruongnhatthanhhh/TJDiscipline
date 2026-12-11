export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { badRequest, parseFundFields, parseIds, readBody, withUser } from "@/lib/api";
import { createFund, listFunds } from "@/lib/data/finance/funds";

export async function GET() {
  return withUser(async (user) => NextResponse.json({ myId: user.id, funds: await listFunds(user.id) }));
}

export async function POST(req: NextRequest) {
  return withUser(async (user) => {
    const body = await readBody(req);
    const fields = parseFundFields(body);
    if (!fields) return badRequest("Vui lòng nhập tên quỹ (tối đa 100 ký tự)");
    const inviteIds = parseIds(body.inviteIds).filter((id) => id !== user.id);
    return NextResponse.json({ id: await createFund(user.id, fields, inviteIds) });
  });
}
