export const dynamic = "force-dynamic";

import { NextRequest } from "next/server";
import { badRequest, readBody, withUser } from "@/lib/api";
import { addFundTransaction } from "@/lib/data/finance/funds";

const MAX_AMOUNT = 999_999_999_999; // giới hạn của cột NUMERIC(14, 2)

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return withUser(async (user) => {
    const { id } = await params;
    const { type, amount, note } = await readBody(req);
    if (type !== "deposit" && type !== "withdraw") return badRequest("Loại giao dịch không hợp lệ");
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
      return badRequest("Số tiền không hợp lệ");
    }

    const result = await addFundTransaction(id, user.id, {
      type,
      amount,
      note: typeof note === "string" ? note.trim().slice(0, 500) || null : null,
    });
    return result === "insufficient" ? badRequest("Số dư quỹ không đủ") : result === "ok";
  });
}
