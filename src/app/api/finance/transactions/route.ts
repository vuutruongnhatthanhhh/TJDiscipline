export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { monthRange } from "@/lib/finance/date";
import { listTransactionPage } from "@/lib/data/finance/transactions";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const kindParam = searchParams.get("kind");
  const kind = kindParam === "expense" || kindParam === "income" ? kindParam : "all";
  const page = Number.parseInt(searchParams.get("page") ?? "", 10) || 1;

  // Không truyền month = xem tất cả các tháng.
  const month = searchParams.get("month");
  const match = month?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (month && !match) return NextResponse.json({ error: "Tháng không hợp lệ" }, { status: 400 });
  const range = match ? monthRange(Number(match[1]), Number(match[2])) : undefined;

  try {
    return NextResponse.json(await listTransactionPage(user.id, kind, page, range));
  } catch (err) {
    console.error("Lấy sổ giao dịch thất bại:", err);
    return NextResponse.json({ error: "Không tải được sổ giao dịch" }, { status: 500 });
  }
}
