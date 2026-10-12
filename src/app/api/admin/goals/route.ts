export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { adminListGoals } from "@/lib/data/goals";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  try {
    const goals = await adminListGoals();
    return NextResponse.json({ goals });
  } catch (err) {
    console.error("Lấy danh sách mục tiêu (admin) thất bại:", err);
    return NextResponse.json({ error: "Không tải được danh sách" }, { status: 500 });
  }
}
