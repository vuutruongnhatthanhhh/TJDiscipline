export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { adminSetTaskCheckin } from "@/lib/data/goals";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; taskId: string }> }) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const { taskId } = await params;
  const body = await req.json().catch(() => null);
  const date = body?.date;
  const checked = body?.checked;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof checked !== "boolean") {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }

  try {
    await adminSetTaskCheckin(taskId, date, checked);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Cập nhật điểm danh (admin) thất bại:", err);
    return NextResponse.json({ error: "Cập nhật thất bại" }, { status: 500 });
  }
}
