export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, readBody, withUser } from "@/lib/api";
import { setInvestmentValue } from "@/lib/data/finance/investments";

const MAX_VALUE = 999_999_999_999; // giới hạn của cột NUMERIC(14, 2)

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { value } = await readBody(req);
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > MAX_VALUE) {
      return badRequest("Số tiền không hợp lệ");
    }
    return setInvestmentValue(user.id, id, value);
  });
}
