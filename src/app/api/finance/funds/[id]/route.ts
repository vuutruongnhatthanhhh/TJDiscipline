export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { badRequest, parseFundFields, readBody, withUser } from "@/lib/api";
import { deleteFund, getFundDetail, updateFund } from "@/lib/data/finance/funds";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  return withUser(async (user) => {
    const detail = await getFundDetail((await params).id, user.id);
    return detail ? NextResponse.json({ myId: user.id, ...detail }) : false;
  });
}

export async function PATCH(req: NextRequest, { params }: Context) {
  return withUser(async (user) => {
    const { id } = await params;
    const fields = parseFundFields(await readBody(req));
    if (!fields) return badRequest("Vui lòng nhập tên quỹ (tối đa 100 ký tự)");
    return updateFund(id, user.id, fields);
  });
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  return withUser(async (user) => deleteFund((await params).id, user.id));
}
